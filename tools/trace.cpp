// Diffuse path tracer. CPU build tool only. The browser has no native dependencies.
#include "transport.hpp"
struct Result {
    Vec sky,sunA,sunB,sunC,art,bio,lab;
    float openness;
    Vec& emit(float group){return group==1?bio:group==2?lab:art;}
    Result operator*(float f)const{return {sky*f,sunA*f,sunB*f,sunC*f,art*f,bio*f,lab*f,openness*f};}
    Result& operator+=(const Result& b){
        sky+=b.sky;sunA+=b.sunA;sunB+=b.sunB;sunC+=b.sunC;art+=b.art;bio+=b.bio;lab+=b.lab;openness+=b.openness;
        return *this;
    }
};
vector<Result> irradiance;
// Practical luminaires are sampled as finite sources. Their emitting geometry
// remains visible for indirect bounces and for highlights in the renderer.
void directLights(Vec start, Vec n, Sampler& rng, Result& out) {
    for(auto& lamp:lights) {
        Vec delta=lamp.p-start;
        float d2=delta.norm();
        if(d2>25 || n.dot(delta)<-lamp.radius)continue;
        float r=lamp.radius,dist=sqrtf(d2);
        float beam=1.f;
        if(lamp.outer>0.f){
            float t=clamp((-lamp.axis.dot(delta)/max(dist,.0001f)-lamp.outer)/(lamp.inner-lamp.outer),0.f,1.f);
            beam=t*t*(3.f-2.f*t);
        }
        float level=beam*lamp.color.maxc()/(d2+r*r);
        if(level<.0005f)continue;
        int nSamples=clamp(int(1+sqrtf(level)*rays*.19f),1,min(rays,48));
        Basis f(delta.unit());
        float energy=0, seed=rng.random();
        for(int i=0;i<nSamples;i++) {
            float a=6.283185f*(seed+i*.618034f),r0=sqrtf((i+rng.random())/nSamples)*r;
            Vec dir=(delta+(f.a*cosf(a)+f.b*sinf(a))*r0).unit();
            float nl=n.dot(dir);
            if(nl>0 && unoccluded(start,dir,dist-.0007f))energy+=nl;
        }
        out.emit(lamp.group)+=lamp.color*(beam*energy/(nSamples*(d2+r*r)))*max(0.f,min(1.f,(25.f-d2)*.1f));
    }
}
Result trace(unsigned index) {
    Sample s=samples[index];
    Result out{};
    if(s.n.norm()<.4f)return out;
    Vec pos=s.p+s.n*.00044f;
    Sampler rng{hashID(index+33533u)|1u};
    Basis basis(s.n);
    float du=rng.random(),dv=rng.random();
    for(int i=0;i<rays;i++){
        Vec p=pos,weight{1,1,1};
        float u=(i+du)/rays, v=fmodf(i*.618034f+dv,1.f);
        Vec d=basis.hemi(u,v);
        for(int j=0;j<depth;j++){
            RayHit query;
            query.ray={p,.00015f,d};
            query.hit.geomID=~0u;
            rtcIntersect1(scene,&query,nullptr);
            if(j==0)out.openness+=min(1.f,query.ray.farT*4.6f);
            if(query.hit.geomID==~0u){
                // Open ravine to the south. The canopy filters the bright sky,
                // with a softer green bounce from wet leaves and the forest floor.
                const float f=clamp(.31f+1.04f*d.y,0.f,1.f);
                float gap=clamp(-1.65f*d.z-abs(d.x)-.27f,0.f,1.f);
                Vec env=Vec{.168f,.247f,.137f}+Vec{.443f,.561f,.587f}*f+Vec{.21f,.242f,.201f}*gap;
                int hit=plantHit(p,d);
                if(hit<0)out.sky+=weight*env;
                else {
                    const auto& l=leafLight[hit];
                    Vec leaf=weight*l.diffuse;
                    out.sky+=weight*env*.38f+leaf*(.672f+.51f*f);
                    out.sunA+=leaf*l.bounce.x;
                    out.sunB+=leaf*l.bounce.y;
                    out.sunC+=leaf*l.bounce.z;
                }
                break;
            }
            Vec n=query.hit.normal.unit();
            if(n.dot(d)>0)n=n*-1.f;
            p+=d*query.ray.farT+n*.00036f;
            const auto& mat=materials[query.hit.primID];
            // Samples and filaments illuminate even the first hit. Unlike
            // fittings, their actual curved shapes are the area emitters.
            if(j!=0 || mat.group==1 || mat.light.maxc()<=2.f)out.emit(mat.group)+=weight*mat.light;
            weight=weight*mat.alb;
            float m=weight.maxc();
            if(m<.002f)break;
            float a=n.dot(sunA),b=n.dot(sunB),c=n.dot(sunC);
            if(a>0 && unoccluded(p,sunA))out.sunA+=weight*transmission(p,sunA)*a;
            if(b>0 && unoccluded(p,sunB))out.sunB+=weight*transmission(p,sunB)*b;
            if(c>0 && unoccluded(p,sunC))out.sunC+=weight*transmission(p,sunC)*c;
            if(j+1==depth)break;
            if(j>0) {
                float cont=min(.94f,m*2.85f);
                if(rng.random()>cont)break;
                weight=weight*(1.f/cont);
            }
            d=Basis(n).hemi(rng.random(),rng.random());
        }
    }
    out=out*(1.f/rays);
    directLights(pos,s.n,rng,out);
    return out;
}
// Oriented Gaussian kernels in world space with a narrower bandwidth along
// the normal. Fine charts have a separate, denser hash grid. Keep the centre
// visibility term so nearby surfaces cannot wash out contact occlusion.
void filter(float radius) {
    const unsigned mask=(1u<<21)-1;
    vector<int> first(mask+1,-1),chain(samples.size(),-1);
    auto hashCell=[&](int x,int y,int z){return ((x*92837111u)^(y*689287499u)^(z*283923481u))&mask;};
    auto scale=[&](int i){return (fine[i]?5.f:1.f)/radius;};
    for(int i=0;i<(int)samples.size();i++){
        auto s=samples[i];if(s.n.norm()<.4f)continue;
        Vec c=s.p*scale(i);
        unsigned addr=hashCell(floorf(c.x),floorf(c.y),floorf(c.z));
        chain[i]=first[addr];
        first[addr]=i;
    }
    vector<Result> filtered(samples.size());
    parallel("Filter",[&](int i){
        auto s=samples[i];
        if(s.n.norm()<.4f)return;
        float inv=scale(i);
        Vec c=s.p*inv;
        int x0=floorf(c.x),y0=floorf(c.y),z0=floorf(c.z);
        Result src=irradiance[i], sum=src*.86f;
        float denom=.86f;
        int skip=0;
        for(int ix=-1;ix<=1;ix++)for(int iy=-1;iy<=1;iy++)for(int iz=-1;iz<=1;iz++) {
            for(int j=first[hashCell(x0+ix,y0+iy,z0+iz)];j>=0;j=chain[j]){
                if(i==j||fine[i]!=fine[j])continue;
                auto p=samples[j];
                Vec dp=s.p-p.p;
                float r2=dp.norm()*(inv*inv);
                if(r2>=1)continue;
                float angle=s.n.dot(p.n);
                if(angle<.83f)continue;
                float h=s.n.dot(dp)*inv;
                if(abs(h)>.14f)continue;
                const auto& b=irradiance[j];
                float diff=src.openness-b.openness;
                if(abs(diff)>.29f)continue;
                float k=expf(-4.15f*r2-173.f*h*h-37.f*diff*diff-12.f*(1.f-angle));
                k*=angle*angle;
                sum+=b*k;
                denom+=k;
                if(++skip>96)break;
            }
        }
        auto f=sum*(1.f/denom);
        float ao=clamp((src.openness+.09f)/(f.openness+.09f),.5f,1.3f);
        f=f*(.48f+.52f*ao);
        f.art=f.art*.68f+src.art*.32f;
        f.lab=f.lab*.68f+src.lab*.32f;
        f.bio=f.bio*.82f+src.bio*.18f;
        f.openness=src.openness*.64f+f.openness*.36f;
        filtered[i]=f;
    });
    irradiance.swap(filtered);
}
int main(int argc,char** argv){
    if(argc>1)rays=atoi(argv[1]);
    if(argc>2)depth=atoi(argv[2]);
    if(argc>3)threads=atoi(argv[3]);
    void* device=nullptr;
    if(int err=openWorld(device))return err;
    irradiance.resize(samples.size());
    printf("BVH ready in %.2fs / %u faces / %d spp / %d bounces\n",elapsed(),counts[2],rays,depth);fflush(stdout);
    leafLight.resize(canopy.size());
    parallel("Forest",lightLeaf,canopy.size());
    parallel("Trace",[](unsigned i){irradiance[i]=trace(i);});
    rtcReleaseScene(forest);rtcReleaseScene(scene);rtcReleaseDevice(device);
    filter(rays<96?.155f:rays<800?.115f:.089f);
    filter(rays<300?.078f:.059f);
    auto f=fopen(".work/diffuse.bin","wb");
    if(!f)return 5;
    auto encode=[](float v,float scale=1.f)->unsigned char{
        return lroundf(255.f*sqrtf(clamp(v*scale,0.f,1.f)));
    };
    vector<unsigned char> packed(irradiance.size()*24);
    for(size_t i=0;i<irradiance.size();i++){
        auto& a=irradiance[i];
        auto write=[&](int layer,Vec value,float scale,float extra){
            auto ptr=packed.data()+(layer*irradiance.size()+i)*4;
            ptr[0]=encode(value.x,scale);ptr[1]=encode(value.y,scale);
            ptr[2]=encode(value.z,scale);ptr[3]=encode(extra);
        };
        write(0,a.sunA,1.65f,a.sky.x);
        write(1,a.sunB,1.65f,a.sky.z*.8f);
        write(2,a.art,1.f/4.f,a.openness);
        write(3,a.sunC,1.65f,a.sky.y);
        write(4,a.bio,1.f/4.f,0.f);
        write(5,a.lab,1.f/4.f,0.f);
    }
    if(fwrite(packed.data(),1,packed.size(),f)!=packed.size())return 6;
    fclose(f);
    printf("Finished in %.1fs\n",elapsed());
}
