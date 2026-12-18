// Light-space pass of the offline baker. Inspired by QuasiRay's surface
// cache and photon splats. This implementation uses the habitat's own
// chart topology, Embree scene and independently relightable light bases.
#include "transport.hpp"
#include <utility>

constexpr float pi=3.14159265358979323846f;
constexpr unsigned none=~0u;
constexpr Vec white{1,1,1};
struct Attribute {Vec n; float u,v,rough,metal,type;};
struct Shell {Vec p,n,tint;float density,radius;};
struct Pane {Vec p,a,b;};
struct Optical {
    vector<Attribute> attrs;
    vector<Shell> glass;
    vector<Tri> faces;
    vector<Pane> windows;
    unsigned width,glassID;
    void read(void* device){
        FILE* file=fopen(".work/optics.bin","rb");
        if(!file)abort();
        unsigned h[4];
        if(fread(h,4,4,file)!=4)abort();
        width=h[0];
        loadData(file,attrs,vertices.size());
        loadData(file,glass,h[1]);
        loadData(file,faces,h[2]);
        loadData(file,windows,h[3]);
        fclose(file);
        // Add transparent geometry only after the diffuse bake. The
        // acceleration structure now returns the nearest optical interface.
        void* mesh=rtcNewGeometry(device,0);
        rtcSetSharedGeometryBuffer(mesh,1,0,0x9003,glass.data(),0,sizeof(Shell),glass.size());
        rtcSetSharedGeometryBuffer(mesh,0,0,0x5003,faces.data(),0,sizeof(Tri),faces.size());
        rtcCommitGeometry(mesh);
        glassID=rtcAttachGeometry(scene,mesh);
        rtcReleaseGeometry(mesh);
        rtcCommitScene(scene);
        if(rtcGetDeviceError(device))abort();
    }
} optics;

constexpr float sq(float x){return x*x;}
constexpr float luma(Vec c){return .2126f*c.x+.7152f*c.y+.0722f*c.z;}
float sat(float v){return clamp(v,0.f,1.f);}
Vec lerp(Vec a,Vec b,float t){return a+(b-a)*t;}
Vec positive(Vec v){return {max(0.f,v.x),max(0.f,v.y),max(0.f,v.z)};}
float fifth(float x){return x*sq(sq(x));}
Vec absorption(Vec extinction,float d){
    return {expf(-d*extinction.x),expf(-d*extinction.y),expf(-d*extinction.z)};
}
// Oriented surface elements share the addresses of the existing light maps.
// The last two coefficients are the first harmonic of the moving pool of
// light from the central column. They need no extra GPU texture or fetch.
struct Radiance {
    Vec rgb[6]{};
    float cosTerm=0,sinTerm=0;
    void add(const Radiance& v,float k){
        for(int i=0;i<6;i++)rgb[i]+=v.rgb[i]*k;
        cosTerm+=v.cosTerm*k;
        sinTerm+=v.sinTerm*k;
    }
};
vector<Radiance> flux;
vector<float> area;
struct Deposit {
    unsigned id;
    float u,v;
    Vec value;
    int layer,phase;
};
unsigned address(const Attribute& a){return unsigned(abs(a.u))+unsigned(a.v)*optics.width;}
void measureSurfaces(){
    area.resize(samples.size());
    flux.resize(samples.size());
    for(const auto& t:triangles){
        const auto &a=optics.attrs[t.a],&b=optics.attrs[t.b],&c=optics.attrs[t.c];
        Vec u=vertices[t.b]-vertices[t.a],v=vertices[t.c]-vertices[t.a];
        const float size=.5f*sqrtf(u.cross(v).norm());
        // One chart represents two triangles. Integrate the linear basis
        // exactly: border elements own half cells, corners quarter cells.
        if(a.u>0&&b.u>0&&c.u>0){
            int x0=min({a.u,b.u,c.u}),y0=min({a.v,b.v,c.v});
            int x1=max({a.u,b.u,c.u}),y1=max({a.v,b.v,c.v});
            if(x1==x0||y1==y0)abort();
            float unit=size/((x1-x0)*(y1-y0));
            for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++)
                area[x+optics.width*y]+=unit*(x==x0||x==x1?.5f:1.f)*(y==y0||y==y1?.5f:1.f);
        }else{
            for(auto j:{t.a,t.b,t.c})area[address(optics.attrs[j])]+=size/3;
        }
    }
}
void deposit(const Deposit &s){
    const Tri& t=triangles[s.id];
    const auto &a=optics.attrs[t.a],&b=optics.attrs[t.b],&c=optics.attrs[t.c];
    const float i=max(0.f,1-s.u-s.v);
    auto splat=[&](unsigned j,float weight){
        if(weight<=0)return;
        auto& dst=flux[j];
        dst.rgb[s.layer]+=s.value*weight;
        if(s.phase>=0){
            const float m=2*luma(s.value)*weight;
            switch(s.phase) {
                case 0:dst.cosTerm+=m;break;
                case 1:dst.sinTerm+=m;break;
                case 2:dst.cosTerm-=m;break;
                case 3:dst.sinTerm-=m;break;
            }
        }
    };
    if(a.u>0&&b.u>0&&c.u>0){
        float x=clamp(a.u*i+b.u*s.u+c.u*s.v,min({a.u,b.u,c.u}),max({a.u,b.u,c.u}))-.5f;
        float y=clamp(a.v*i+b.v*s.u+c.v*s.v,min({a.v,b.v,c.v}),max({a.v,b.v,c.v}))-.5f;
        unsigned px=x,py=y,k=px+py*optics.width;
        x-=px;y-=py;
        splat(k,(1.f-x)*(1.f-y));splat(k+1,x*(1.f-y));
        splat(k+optics.width,(1.f-x)*y);splat(k+optics.width+1,x*y);
    }else{
        splat(address(a),i);splat(address(b),s.u);splat(address(c),s.v);
    }
}

// One microfacet reflection, followed by any intervening transmission.
// GGX importance sampling with a Smith masking factor for grazing angles.
bool glossy(Vec& d,Vec& energy,Vec n,const Attribute& a,const Material& m,Sampler& rng){
    if(a.type==6||a.type==7||a.type==16||a.type==17)return false;
    float rough=max(.062f,a.rough),alpha=rough*rough;
    float u=rng.random(),angle=2*pi*rng.random();
    float tangent=alpha*sqrtf(u/max(1.e-7f,1-u));
    Basis f(n);
    Vec h=(n+(f.a*cosf(angle)+f.b*sinf(angle))*tangent).unit();
    float vh=-d.dot(h),nv=-d.dot(n),nh=n.dot(h);
    if(vh<=0||nv<=.001f||nh<.001f)return false;
    d=d+h*(2*vh);
    float nl=d.dot(n);
    if(nl<=.001f)return false;
    auto smith=[alpha](float nd){return 2*nd/(nd+sqrtf(sq(alpha)+(1-sq(alpha))*sq(nd)));};
    Vec f0=lerp(white*.038f,m.alb*(1.f/(1-.61f*a.metal)),a.metal);
    Vec F=lerp(f0,white,fifth(1-sat(vh)));
    float weight=smith(nv)*smith(nl)*vh/(nv*nh);
    energy=energy*F*min(1.5f,weight);
    return true;
}
// Snell refraction and unpolarized dielectric Fresnel. A ray travelling
// above the critical angle stays in the medium and reflects internally.
bool interfaceRay(Vec& d,Vec n,float n0,float n1,Vec& energy){
    float cos0=sat(-n.dot(d)),eta=n0/n1;
    float s2=sq(eta)*(1.f-sq(cos0));
    if(s2>=1.f){
        d=d+n*(2*cos0);
        return false;
    }
    float cos1=sqrtf(1.f-s2);
    float fs=sq((n0*cos0-n1*cos1)/max(1.e-6f,n0*cos0+n1*cos1));
    float fp=sq((n0*cos1-n1*cos0)/max(1.e-6f,n0*cos1+n1*cos0));
    energy=energy*(1-.5f*(fs+fp));
    d=(d*eta+n*(eta*cos0-cos1)).unit();
    return true;
}
Vec waveNormal(Vec normal,Vec pos,int phase){
    float a=atan2f(normal.z,normal.x),y=pos.y;
    float t=.5f*pi*phase;
    // Perturb the exit normal by a small, spatially coherent displacement
    // of the water layer. The receiving surface is always a real ray hit.
    float p=.064f*sinf(19*a+6.6f*y+t)+.031f*sinf(31*a-9.8f*y-t);
    float q=.082f*cosf(15*a-23*y+t)+.049f*sinf(12*a+18.6f*y-t);
    return (normal+Vec{-normal.z*p,q,normal.x*p}).unit();
}

// Flags are explicit to distinguish focused light from the straight path
// that is already included by the diffuse solver. For the central vessel
// and specimen jars the latter is subtracted at its *own* first receiver.
struct Path {
    Vec p,d,energy;
    int layer,phase=-1;
    unsigned seed;
};
enum Event {noneYet,reflection,wet,tank,straight};
struct Landing {
    Deposit hit;
    Event cause;
    explicit operator bool()const{return hit.id!=none;}
};
const Landing miss{{none,0,0,{},0,-1},noneYet};
Landing track(Path src,bool baseline=false){
    Sampler rng{src.seed};
    Vec p=src.p,d=src.d,w=src.energy,loss{};
    Event event=baseline?straight:noneYet;
    float index=1;
    for(int k=0;k<12;k++){
        RayHit q;
        q.ray={p,.00006f,d,0.f,22.f};q.hit.geomID=none;
        rtcIntersect1(scene,&q,nullptr);
        if(q.hit.geomID==none)return miss;
        const auto& hit=q.hit;
        const auto id=hit.primID;
        const bool shell=hit.geomID==optics.glassID;
        p+=d*q.ray.farT;
        if(index>1)w=w*absorption(loss,q.ray.farT);
        const float u=hit.u,v=hit.v,b=1-u-v;
        const auto& tri=shell?optics.faces[id]:triangles[id];
        const bool liquid=!shell&&optics.attrs[tri.a].type==15;
        if(!shell&&!liquid){
            const auto &a=optics.attrs[tri.a];
            Vec n=hit.normal.unit();
            if(n.dot(d)>0)return miss;
            // Direct hits of emitters are not receiving surfaces.
            if(a.type==6||a.type==7||a.type==15||a.type==16||a.type==17)return miss;
            if(event!=noneYet)return {{id,u,v,w,src.layer,src.phase},event};
            if(!glossy(d,w,n,a,materials[id],rng))return miss;
            event=reflection;
            p+=n*.00029f;
            continue;
        }
        if(baseline){
            if(liquid)return miss; // opaque in the original direct-light pass
            p+=d*.00009f;
            continue;
        }
        Vec n,tint;
        bool column=false;
        if(shell){
            const auto &a=optics.glass[tri.a],&c=optics.glass[tri.b],&e=optics.glass[tri.c];
            n=(a.n*b+c.n*u+e.n*v).unit();
            tint=a.tint;
            if(a.density<.01f){
                // A several-millimetre clear wall with nearly parallel
                // interfaces exits parallel to the incident ray, displaced.
                if(d.dot(n)>0)n=n*-1.f;
                Vec through=d;
                if(!interfaceRay(through,n,1,1.51f,w))return miss;
                float width=clamp(.023f*a.radius,.00027f,.0029f);
                p+=through*(width/max(.28f,-n.dot(through)));
                w=w*.955f;
                continue;
            }
            column=a.density>.6f;
            if(column&&src.phase>=0)n=waveNormal(n,p,src.phase);
        }else{
            const auto &a=optics.attrs[tri.a],&c=optics.attrs[tri.b],&e=optics.attrs[tri.c];
            n=(a.n*b+c.n*u+e.n*v).unit();
            const Vec col=materials[id].light;
            tint=col*(1.f/max(.0001f,col.maxc()));
        }
        const bool exit=d.dot(n)>0;
        if(exit)n=n*-1.f;
        const float ior=column?1.333f:1.352f;
        const Vec ext=column?Vec{1.48f,.284f,.327f}:
            (white-tint)*(shell?3.5f:13.6f)+white*.415f;
        // A light may start inside the transparent medium.
        if(exit&&index==1){
            w=w*absorption(ext,q.ray.farT);
            index=ior;
            loss=ext;
        }
        if(interfaceRay(d,n,index,exit?1.f:ior,w)){
            index=exit?1.f:ior;
            loss=exit?Vec{}:ext;
        }
        if(event!=reflection)event=liquid?wet:tank;
        p+=d*.00011f;
    }
    return miss;
}

// Shifted Hammersley sequences, independently scrambled per emitter.
float reversed(unsigned x){
    x=(x<<16)|(x>>16);
    x=((x&0x00ff00ffu)<<8)|((x&0xff00ff00u)>>8);
    x=((x&0x0f0f0f0fu)<<4)|((x&0xf0f0f0f0u)>>4);
    x=((x&0x33333333u)<<2)|((x&0xccccccccu)>>2);
    x=((x&0x55555555u)<<1)|((x&0xaaaaaaaau)>>1);
    return (x>>8)*(1.f/16777216.f);
}
struct Counters {
    uint64_t paths=0,gloss=0,water=0,volume=0,cancelled=0,received=0;
    void add(const Counters& v){
        paths+=v.paths;gloss+=v.gloss;water+=v.water;
        volume+=v.volume;cancelled+=v.cancelled;received+=v.received;
    }
} stats;
struct Packet {
    vector<Deposit> data;
    Counters counters;
    void trace(Path src){
        auto hit=track(src);
        counters.paths++;
        if(!hit)return;
        if(hit.cause==tank){
            // Mix the resolved transport with a fraction of the broad
            // scattered glow. Only this component replaces a straight path.
            hit.hit.value=hit.hit.value*.653f;
            auto normal=track(src,true);
            if(normal){
                normal.hit.value=normal.hit.value*-.653f;
                normal.hit.phase=-1;
                data.push_back(normal.hit);
                counters.cancelled++;
            }
            counters.volume++;
        }else if(hit.cause==wet)counters.water++;
        else counters.gloss++;
        counters.received++;
        data.push_back(hit.hit);
    }
};
template<class F>
void emit(unsigned total,unsigned seed,F launch){
    // Bound the temporary storage independently of the photon budget.
    constexpr unsigned batch=4096,chunk=batch*96;
    for(unsigned start=0;start<total;start+=chunk){
        const unsigned end=min(total,start+chunk);
        unsigned work=(end-start+batch-1)/batch;
        vector<Packet> packets(work);
        atomic_uint cursor=0;
        vector<thread> workers;
        for(int i=0;i<threads;i++)workers.emplace_back([&]{
            while(true){
                auto j=cursor.fetch_add(1);
                if(j>=work)break;
                for(unsigned k=start+j*batch;k<min(end,start+(j+1)*batch);k++){
                    Sampler rnd{hashID(k+seed)|1u};
                    float u=float((double(k)+.5)/total),v=reversed(k^seed);
                    launch(packets[j],rnd,u,v);
                }
            }
        });
        for(auto& t:workers)t.join();
        // Fixed packet order keeps floating point accumulation deterministic,
        // including across builds with different thread counts.
        for(const auto& packet:packets){
            stats.add(packet.counters);
            for(const auto& d:packet.data)deposit(d);
        }
    }
}
void throughWindows(Vec sun,int layer,float quality){
    for(auto pane:optics.windows){
        Vec a=pane.a-pane.p,b=pane.b-pane.p;
        Vec n=a.cross(b);
        float aperture=-n.dot(sun);
        if(aperture<.0001f)continue;
        unsigned nShots=max(2048,int(aperture*quality*720000));
        emit(nShots,hashID(nShots+layer),[&](Packet& packet,Sampler& rng,float u,float v){
            Vec p=pane.p+a*u+b*v;
            if(!unoccluded(p,sun))return;
            Vec w=transmission(p,sun)*(aperture/nShots);
            if(w.maxc()>0)packet.trace({p,sun*-1.f,w,layer,-1,rng.state});
        });
    }
}
void lamps(float quality){
    for(unsigned i=0;i<lights.size();i++){
        const auto& lamp=lights[i];
        const int layer=lamp.group==1?4:lamp.group==2?5:2;
        const float energy=lamp.color.maxc();
        const bool pool=layer==4&&lamp.radius>.2f;
        int phases=pool?4:1;
        float budget=layer==5&&lamp.radius>.1f&&lamp.p.y>1.3f&&lamp.p.y<1.7f?
            2750000:pool?425000:std::clamp(2900000.f*energy,57000.f,1480000.f);
        unsigned nShots=max(2048,int(quality*budget));
        float cosMax=lamp.outer>0?lamp.outer:-1;
        float solid=2*pi*(1-cosMax);
        const Vec axis=lamp.outer>0?lamp.axis:Vec{0,1,0};
        const Basis frame(axis);
        emit(nShots,hashID(i+42),[&](Packet& packet,Sampler& rng,float u,float v){
            float phi=2*pi*u,c=1-v*(1-cosMax);
            float s=sqrtf(max(0.f,1-sq(c)));
            Vec dir=axis*c+(frame.a*cosf(phi)+frame.b*sinf(phi))*s;
            float t=lamp.outer>0?sat((c-lamp.outer)/(lamp.inner-lamp.outer)):1;
            float beam=t*t*(3-2*t);
            Basis disc(dir);
            float r=sqrtf(rng.random())*lamp.radius,angle=2*pi*rng.random();
            if(pool)r*=.235f;
            Vec p=lamp.p+(disc.a*cosf(angle)+disc.b*sinf(angle))*r;
            Vec w=lamp.color*(solid*beam/(nShots*phases));
            for(int j=0;j<phases;j++)
                packet.trace({p,dir,w,layer,pool?j:-1,rng.state});
        });
    }
}


// World-space density estimate. Each deposit is energy, not irradiance.
// Normalize by the integral of the oriented surface basis, including the
// unlit elements. Otherwise sparse arrivals would blow out dark surfaces.
vector<unsigned char> maps;
float amount=1;
float decode(unsigned char v,float scale=1){return sq(v/255.f)*scale;}
unsigned char pack(float x,float scale=1){
    return lroundf(255*sqrtf(sat(x/scale)));
}
void resolve(unsigned i,const Radiance& light,float invA){
    const size_t stride=samples.size()*4ull;
    auto layer=[&](size_t k){return maps.data()+k*stride+i*4;};
    float osc[2]={};
    for(int k=0;k<6;k++){
        auto p=layer(k);
        const float sc=k==0||k==1||k==3?1.f/1.65f:4.f;
        Vec base={decode(p[0],sc),decode(p[1],sc),decode(p[2],sc)};
        Vec added=light.rgb[k]*invA;
        // Limit rare intense photon landings on extremely small triangles,
        // preserving the chromaticity and the sign of the correction.
        float ceiling=(sc<1?.017f:k==5?.29f:.095f)+base.maxc()*.84f;
        float ratio=max(added.maxc(),(added*-1.f).maxc())/ceiling;
        float gain=amount/sqrtf(1.f+sq(ratio));
        Vec value=positive(base+added*gain);
        if(k==4){
            float denom=.019f+luma(value);
            float x=light.cosTerm*invA*gain/denom;
            float y=light.sinTerm*invA*gain/denom;
            float clip=1.f/sqrtf(1+(sq(x)+sq(y))/.61f);
            osc[0]=x*clip;osc[1]=y*clip;
        }
        p[0]=pack(value.x,sc);p[1]=pack(value.y,sc);p[2]=pack(value.z,sc);
    }
    for(int k=0;k<2;k++)layer(4+k)[3]=128+int(lroundf(osc[k]*153.f));
}
void gather(){
    const unsigned mask=(1u<<22)-1;
    auto cell=[](int x,int y,int z){return ((x*92837111u)^(y*689287499u)^(z*283923481u))&mask;};
    vector<int> first(mask+1,-1),chain(samples.size(),-1);
    // Truncate the kernels at ~2.8 sigma. Keep bench tops on their own
    // level so cabinet fronts only millimetres away never receive the spill.
    auto scale=[](int i){return fine[i]?1.f/.016f:1.f/.074f;};
    for(int i=0;i<int(samples.size());i++)if(area[i]>0.f){
        Vec c=samples[i].p*scale(i);
        unsigned j=cell(floorf(c.x),floorf(c.y),floorf(c.z));
        chain[i]=first[j];
        first[j]=i;
    }
    parallel("Gaussian cache",[&](unsigned i){
        if(area[i]<=0.f){
            for(unsigned k=4;k<=5;k++)maps[(samples.size()*k+i)*4+3]=128;
            return;
        }
        auto self=samples[i];
        float inv=scale(i);
        Vec c=self.p*inv;
        int x=floorf(c.x),y=floorf(c.y),z=floorf(c.z);
        Radiance value;
        float support=0;
        for(int a=x-1;a<=x+1;a++)for(int b=y-1;b<=y+1;b++)for(int d=z-1;d<=z+1;d++){
            for(int j=first[cell(a,b,d)];j!=-1;j=chain[j]){
                const auto& q=samples[j];
                if(fine[i]!=fine[j])continue;
                Vec delta=(q.p-self.p)*inv;
                float r2=delta.norm();
                if(r2>1)continue;
                float cosN=self.n.dot(q.n),plane=delta.dot(self.n);
                if(cosN<.867f||abs(plane)>.109f)continue;
                float weight=expf(-4.08f*r2-270.f*sq(plane)-8.f*(1-cosN))*sq(cosN);
                value.add(flux[j],weight);
                support+=area[j]*weight;
            }
        }
        resolve(i,value,1.f/max(1.e-7f,support));
    });
}
int main(int argc,char** argv){
    const float quality=argc>1?atof(argv[1]):1.f;
    if(argc>2)threads=atoi(argv[2]);
    const char* source=argc>3?argv[3]:".work/diffuse.bin";
    if(argc>4)amount=atof(argv[4]);
    if(quality<=0||threads<1)return 1;
    void* device=nullptr;
    if(int err=openWorld(device))return err;
    optics.read(device);
    FILE* f=fopen(source,"rb");
    if(!f)return 7;
    loadData(f,maps,samples.size()*24);
    if(fgetc(f)!=EOF)return 7;
    fclose(f);
    measureSurfaces();
    printf("Surface elements: %zu, optical faces: %zu, panes: %zu\n",
        size_t(count_if(area.begin(),area.end(),[](float v){return v>0;})),optics.faces.size(),optics.windows.size());
    for(const auto& [sun,k]:array<pair<Vec,int>,3>{{{sunA,0},{sunB,1},{sunC,3}}}){
        auto prev=stats.gloss;
        throughWindows(sun,k,quality);
        printf("Solar basis %d, %llu reflected paths, %.2f s\n",k,(unsigned long long)(stats.gloss-prev),elapsed());fflush(stdout);
    }
    lamps(quality);
    rtcReleaseScene(scene);rtcReleaseScene(forest);rtcReleaseDevice(device);
    printf("Received %llu / %llu, specular %llu, liquid %llu, volumes %llu, corrected %llu, %.2f s\n",
        (unsigned long long)stats.received,(unsigned long long)stats.paths,(unsigned long long)stats.gloss,
        (unsigned long long)stats.water,(unsigned long long)stats.volume,(unsigned long long)stats.cancelled,elapsed());
    if(!stats.water||!stats.volume||!stats.gloss)return 8;
    gather();
    f=fopen(".work/irradiance.bin","wb");
    if(!f||fwrite(maps.data(),1,maps.size(),f)!=maps.size())return 9;
    fclose(f);
    f=fopen(".work/photons.json","wb");
    if(!f)return 10;
    fprintf(f,"{\"paths\":%llu,\"reflections\":%llu,\"liquids\":%llu,\"volumes\":%llu,\"quality\":%.4f,\"gain\":%.4f}\n",
        (unsigned long long)stats.paths,(unsigned long long)stats.gloss,(unsigned long long)stats.water,
        (unsigned long long)stats.volume,quality,amount);
    fclose(f);
    printf("Complete, %.1f s\n",elapsed());
}

