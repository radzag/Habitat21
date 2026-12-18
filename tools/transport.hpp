#pragma once
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <vector>
#include <cassert>
using namespace std;
struct Vec {
    float x,y,z;
    Vec operator*(Vec b)const{return {x*b.x,y*b.y,z*b.z};}
    Vec operator*(float f)const{return {x*f,y*f,z*f};}
    Vec operator+(Vec b)const{return {x+b.x,y+b.y,z+b.z};}
    Vec operator-(Vec b)const{return {x-b.x,y-b.y,z-b.z};}
    Vec& operator+=(Vec b){return *this=*this+b;}
    float maxc()const{return max(x,max(y,z));}
    float dot(Vec b)const{return x*b.x+y*b.y+z*b.z;}
    float norm()const{return dot(*this);}
    Vec unit()const{return *this*(1.f/sqrtf(max(1.e-24f,norm())));}
    Vec cross(Vec b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
};
// Embree 4 single-ray C ABI. An oversized instance stack is harmless for this
// non-instanced triangle scene. This also works with the dylib shipped by Blender.
struct alignas(16) Ray {
    Vec pos; float nearT=.00013f;
    Vec d; float time=0;
    float farT=100; unsigned mask=~0u,id=0,flags=0;
};
struct alignas(16) Hit {
    Vec normal; float u,v;
    unsigned primID,geomID,stack[64];
};
struct alignas(16) RayHit{Ray ray; Hit hit;};
extern "C" {
    void* rtcNewDevice(const char* config);
    int rtcGetDeviceError(void*);
    void* rtcNewScene(void*);
    void* rtcNewGeometry(void*,unsigned);
    void rtcSetSharedGeometryBuffer(void*,unsigned,unsigned,unsigned,const void*,size_t,size_t,size_t);
    void rtcCommitGeometry(void*);
    unsigned rtcAttachGeometry(void*,void*);
    void rtcReleaseGeometry(void*);
    void rtcCommitScene(void*);
    void rtcReleaseScene(void*);
    void rtcReleaseDevice(void*);
    void rtcIntersect1(void*,RayHit*,const void*);
    void rtcOccluded1(void*,Ray*,const void*);
}
struct Sample {Vec p,n;};
struct Material {Vec alb,light;float group;};
struct Light {Vec p,color;float radius,group;Vec axis;float inner,outer;};
static_assert(sizeof(Material)==28 && sizeof(Light)==52);
struct Tri {unsigned a,b,c;};
static_assert(sizeof(Ray)==48 && sizeof(Vec)==12 && sizeof(Sample)==24);
void* scene;
vector<Vec> vertices;
vector<Tri> triangles;
vector<Material> materials;
vector<Sample> samples;
vector<unsigned char> fine;
vector<Light> lights;
Vec sunA,sunB,sunC;
void* forest;
vector<Vec> plants,coords;
vector<Tri> canopy;
vector<unsigned char> fronds;
int atlasW,atlasH;
struct Plant {
    Vec diffuse;  // Mean sky + canopy lighting.
    Vec bounce;   // Three visibility terms towards the sun.
};
vector<Plant> leafLight;
// Continue past the alpha cut-outs of individual fronds. This avoids
// baking shadows of the carrier ribbons into surfaces inside the habitat.
int plantHit(Vec p,Vec d){
    RayHit q;
    q.ray={p,.0002f,d,0,49.f};
    for(int k=0;k<30;k++){
        q.hit.geomID=~0u;
        rtcIntersect1(forest,&q,nullptr);
        if(q.hit.geomID==~0u)return -1;
        auto h=p+d*q.ray.farT;
        unsigned id=q.hit.primID;
        if(!(h.x>-2.45f&&h.x<2.31f&&h.z>-11.321f&&h.z<5.761f&&h.y<3.115f&&h.y>-.324f)){
            auto t=canopy[id];
            int kind=int(coords[t.a].z);
            if(kind<0||kind>3)return id;
            Vec st=coords[t.a]*(1-q.hit.u-q.hit.v)+coords[t.b]*q.hit.u+coords[t.c]*q.hit.v;
            int u=clamp(int((kind%2+.007f+st.x*.986f)*atlasW*.5f),0,atlasW-1);
            int v=clamp(int((kind/2+.993f-st.y*.986f)*atlasH*.5f),0,atlasH-1);
            if(fronds[4*(u+atlasW*v)+3]>(kind?139:128))return id;
        }
        q.ray.nearT=q.ray.farT+.0001f;
        q.ray.farT=49.f;
    }
    return -1;
}
Vec transmission(Vec p,Vec d){
    int id=plantHit(p,d);
    if(id<0)return {1,1,1};
    return coords[canopy[id].a].z<0?Vec{}:Vec{.016f,.046f,.008f};
}
// One more diffuse bounce at the actual forest surface, with two-sided
// transmission through the thinner fronds. The clear sky stays a separate
// basis function so it can be relit independently of direct sun.
void lightLeaf(unsigned i){
    const auto t=canopy[i];
    Vec a=plants[t.a],b=plants[t.b],c=plants[t.c];
    Vec n=(b-a).cross(c-a).unit();
    int kind=int(coords[t.a].z);
    Vec albedo=kind==-1?Vec{.072f,.095f,.042f}:kind<0?Vec{.054f,.087f,.028f}:
        kind==5?Vec{.363f,.067f,.018f}:kind==6?Vec{.359f,.238f,.022f}:Vec{.096f,.209f,.052f};
    Vec p=(a+b+c)*(1.f/3);
    auto measure=[&](Vec sun){
        float nl=abs(n.dot(sun));
        if(nl<.01f)return 0.f;
        auto w=transmission(p+sun*.00022f,sun);
        if(w.y<.5f)return .0f;
        return nl*(kind<0?.58f:.693f);
    };
    leafLight[i]={albedo,{measure(sunA),measure(sunB),measure(sunC)}};
}
int rays=16, depth=3, threads=6;
inline bool unoccluded(Vec p,Vec d,float reach=60.f){
    Ray ray{p,.00016f,d,0,reach};
    rtcOccluded1(scene,&ray,nullptr);
    return ray.farT>=0.f;
}
unsigned hashID(unsigned x) {
    x^=x>>16; x*=0x7feb352du; x^=x>>15; x*=0x846ca68bu; return x^(x>>16);
}
struct Sampler {
    unsigned state;
    float random(){
        state^=state<<13;state^=state>>17;state^=state<<5;
        return (state>>8)*(1.f/16777216.f);
    }
};
struct Basis {
    Vec a,b,n;
    Basis(Vec dir):n(dir){
        a=n.cross(abs(n.y)>.96f?Vec{1,0,0}:Vec{0,1,0}).unit();
        b=n.cross(a);
    }
    Vec hemi(float u,float v)const {
        float r=sqrtf(u),angle=v*(2.f*3.14159265359f);
        return (a*cosf(angle)+b*sinf(angle))*r+n*sqrtf(max(0.f,1.f-u));
    }
};
auto beginT=chrono::steady_clock::now();
float elapsed(){return chrono::duration<float>(chrono::steady_clock::now()-beginT).count();}
template<class F> void parallel(const char* stage,F fn,unsigned size=0) {
    atomic_uint counter=0,progress=0;
    const unsigned block=192;
    if(!size)size=samples.size();
    vector<thread> workers;
    for(int t=0;t<threads;t++)workers.emplace_back([&]{
        while(true){
            auto start=counter.fetch_add(block);
            if(start>=size)break;
            for(unsigned i=start;i<min(size,start+block);i++)fn(i);
            unsigned k=progress.fetch_add(block);
            if(k*10ull/size!=(k+block)*10ull/size){
                printf("%s %2d%%  %.1fs\n",stage,int((k+block)*10ull/size*10),elapsed());
                fflush(stdout);
            }
        }
    });
    for(auto& thread:workers)thread.join();
}
template<typename T>void loadData(FILE* f,vector<T>& data,int n){
    data.resize(n);
    if(fread(data.data(),sizeof(T),n,f)!=size_t(n))abort();
}
unsigned counts[4];
int openWorld(void*& device){
    FILE* f=fopen(".work/world.bin","rb");
    if(!f)return 1;
    fread(counts,sizeof(int),4,f);
    fread(&sunA,sizeof(Vec),1,f);sunA=sunA.unit();
    fread(&sunB,sizeof(Vec),1,f);sunB=sunB.unit();
    fread(&sunC,sizeof(Vec),1,f);sunC=sunC.unit();
    loadData(f,vertices,counts[1]);loadData(f,triangles,counts[2]);
    loadData(f,materials,counts[2]);loadData(f,lights,counts[3]);
    loadData(f,samples,counts[0]);loadData(f,fine,counts[0]);fclose(f);
    device=rtcNewDevice("threads=6");
    if(!device)return 2;
    auto build=[&](const vector<Vec>& pts,const vector<Tri>& tris){
        void* s=rtcNewScene(device);
        void* mesh=rtcNewGeometry(device,0);
        rtcSetSharedGeometryBuffer(mesh,1,0,0x9003,pts.data(),0,sizeof(Vec),pts.size());
        rtcSetSharedGeometryBuffer(mesh,0,0,0x5003,tris.data(),0,sizeof(Tri),tris.size());
        rtcCommitGeometry(mesh);
        rtcAttachGeometry(s,mesh);rtcReleaseGeometry(mesh);
        rtcCommitScene(s);
        return s;
    };
    scene=build(vertices,triangles);
    f=fopen(".work/forest.bin","rb");
    if(!f)return 4;
    unsigned trees[4];
    if(fread(trees,sizeof(int),4,f)!=4)return 4;
    atlasW=trees[2];atlasH=trees[3];
    loadData(f,plants,trees[0]);loadData(f,coords,trees[0]);
    loadData(f,canopy,trees[1]);loadData(f,fronds,atlasW*atlasH*4);
    fclose(f);
    forest=build(plants,canopy);
    int err=rtcGetDeviceError(device);
    if(err){printf("Embree error %d\n",err);return 3;}
    return 0;
}
