// OpenG25. All offsets refer to little-endian arrays in WebAssembly memory.
#include <stdint.h>
#include <stddef.h>
#define M 678540
#define P 299820
#define K 15
#define KITS 111736420u
#define TABLES 8
#define ROWS 2048u
#define BLOCK 65536
#define H (1u<<22)
#define NATIVE (1u<<15)
#define API(name) __attribute__((export_name(#name)))
typedef uint32_t u32;
typedef uint8_t u8;
typedef struct { u32 rs, pos, flags; float mean, inv; } Site;
typedef struct {
    u32 tag,length,native,kits;
    double bias[50], eigen[25];
    Site sites[M];
    float scale[(P+127)/128][76];
    int16_t weights[P][76];
} Map;
typedef struct {
    u32 tag,length,kits,pad;
    float scale[(P+31)/32][25];
    int8_t effect[P][25];
} Gaps;
// Quantized columns, stored in blocks of 2,048 rows to compress well.
typedef struct { float *scale; int8_t *data; u32 n,m; } Columns;
typedef struct { u8 *core; Columns native,extra; } Table;
static Map map;
static u8 kits[KITS] __attribute__((aligned(8)));
static Gaps gaps;
// Slot 6 contains the dense extension. Slots 3 through 5 belong to the parser.
typedef struct {
    Gaps gaps;
    u32 tag;
    double blend, strength, radius, scale[25];
    float centre[128][25], coeff[128][26][26];
} Extension;
static Extension extension;
// Dense residual and two directions associated with differences in marker coverage.
typedef struct {
    float scale[(P+31)/32][25];
    int8_t effect[P][25];
} Weights;
static struct { u32 tag,length; Weights w[3]; } correction;
static u32 lookup[H], more[H], size[K+1], used[K+1];
// Markers outside the grid that help fill the gaps of a chip.
static u32 extras, *xrs, *xpos, *xflags;
static u8 *living, xcalls[1u<<20];
static Columns expected;
static Table tables[TABLES];
// Table for each chip in the profile list. -1 leaves the gaps to the joint solve.
static const int8_t table[K+1]={0,-1,2,1,-1,2,2,-1,-1,3,4,5,5,5,6,7};
static u8 buffer[BLOCK], calls[M], seen[M];
static double result[25], stats[10];
static char line[8192];
static u32 len,skip,vcf,bad,rows,conflict,invalid,build,ready,reference;
void *memset(void *p,int c,size_t n){u8 *x=p;while(n--)*x++=c;return p;}
void *memcpy(void *p,const void *q,size_t n){u8 *x=p;const u8 *y=q;while(n--)*x++=*y++;return p;}

API(address) void *address(int index){
    void *p[]={&map,kits,&gaps,buffer,result,stats,&extension,&correction};
    return index>=0&&index<8?p[index]:NULL;
}
API(length) u32 length(int index){
    u32 sizes[]={sizeof(map),sizeof(kits),sizeof(gaps),sizeof(buffer),sizeof(result),sizeof(stats),sizeof(extension),sizeof(correction)};
    return index>=0&&index<8?sizes[index]:0;
}
static u32 hash(u32 rs){return (rs*2654435761u)>>(32-22);}
static u32 slot(u32 rs){
    u32 j=hash(rs);
    while(lookup[j]&&map.sites[lookup[j]-1].rs!=rs)j=(j+1)&(H-1);
    return j;
}
static u32 slot2(u32 rs){
    u32 j=hash(rs);
    while(more[j]&&xrs[more[j]-1]!=rs)j=(j+1)&(H-1);
    return j;
}
static u8 *columns(Columns *x,u8 *p,u32 n,u32 m){
    x->n=n;x->m=m;x->scale=(void *)p;
    p+=(n+ROWS-1)/ROWS*m*4;
    x->data=(void *)p;
    return p+((n*m+3)&~3u);
}
static void row(const Columns *x,u32 i,double *out){
    u32 b=i/ROWS,first=b*ROWS,n=x->n-first<ROWS?x->n-first:ROWS;
    const int8_t *q=x->data+first*x->m+i-first;
    for(u32 j=0;j<x->m;j++)out[j]=x->scale[b*x->m+j]*q[j*n];
}
static int bit(const u8 *x,u32 i){return x[i/8]>>(i&7)&1;}
API(start) int start(void){
    if(ready)return 1;
    u32 *head=(void *)kits;
    if(map.tag!=0x3147504f||map.length!=M||map.native!=P||map.kits!=K||
       gaps.tag!=0x31504147||gaps.length!=P||
       correction.tag!=0x4138474f||correction.length!=P||
       extension.tag!=0x4137474f||extension.gaps.tag!=0x31504147||extension.gaps.length!=P||
       !(extension.radius>0)||!(extension.blend>=0&&extension.blend<=1)||
       !(extension.strength>=0&&extension.strength<=1)||
       head[0]!=0x3154494b||head[1]>sizeof(xcalls)||head[2]!=TABLES)return 0;
    for(int j=0;j<25;j++)if(!(extension.scale[j]>0))return 0;
    extras=head[1];size[K]=head[3];
    u8 *p=kits+16;
    living=p;p+=(M+31)/32*4;
    xrs=(void *)p;p+=4*extras;xpos=(void *)p;p+=4*extras;xflags=(void *)p;p+=4*extras;
    p=columns(&expected,p,extras,26);
    for(int k=0;k<TABLES;k++){
        if(p+8>kits+KITS)return 0;
        u32 n=((u32 *)p)[0],m=((u32 *)p)[1];
        if(n>P||m>extras)return 0;
        p+=8;tables[k].core=p;p+=(P+31)/32*4;
        p=columns(&tables[k].native,p,n,25);
        p=columns(&tables[k].extra,p,m,25);
    }
    if(p!=kits+KITS)return 0;
    u32 count=0;
    for(u32 i=0;i<M;i++){
        Site s=map.sites[i];
        if(s.rs)lookup[slot(s.rs)]=i+1;
        if(s.flags&NATIVE)count++;
        for(int k=0;k<K;k++)size[k]+=(s.flags>>k)&1;
    }
    for(u32 i=0;i<extras;i++)if(xrs[i])more[slot2(xrs[i])]=i+1;
    return ready=count==P;
}
API(clear) void clear(void){
    memset(calls,3,M);memset(seen,0,M);memset(xcalls,3,sizeof(xcalls));memset(stats,0,sizeof(stats));
    memset(result,0,sizeof(result));memset(used,0,sizeof(used));
    memset(buffer,0,sizeof(buffer));memset(line,0,sizeof(line));
    len=skip=vcf=bad=rows=conflict=invalid=build=reference=0;
}
static int lower(int c){return c>='A'&&c<='Z'?c+32:c;}
static int prefix(const char *s,const char *t){
    while(*t)if(lower(*s++)!=*t++)return 0;
    return 1;
}
static int has(const char *s,const char *t){
    for(;*s;s++)if(prefix(s,t))return 1;
    return 0;
}
static u32 number(const char *s){
    u32 x=0;
    for(;*s;s++){
        if(*s<'0'||*s>'9'||x>400000000)return 0;
        x=x*10+(*s-'0');
    }
    return x;
}
static int base(int c){
    switch(lower(c)){case 'a':return 0;case 'c':return 1;case 'g':return 2;case 't':return 3;}
    return -1;
}
static int find(u32 chr,u32 pos,const char *key){
    u32 rs=prefix(key,"rs")?number(key+2):0;
    if(rs){
        int i=(int)lookup[slot(rs)]-1;
        if(i>=0&&((map.sites[i].flags>>16)&31)==chr)return i;
        if(!vcf||build!=37)return -1;
    }
    if(build!=37||!pos)return -1;
    int a=0,b=M;
    while(a<b){
        int j=(a+b)/2;Site *s=map.sites+j;
        u32 c=(s->flags>>16)&31;
        if(c<chr||(c==chr&&s->pos<pos))a=j+1;else b=j;
    }
    return a<M&&((map.sites[a].flags>>16)&31)==chr&&map.sites[a].pos==pos?a:-1;
}
static int find2(u32 chr,u32 pos,const char *key){
    u32 rs=prefix(key,"rs")?number(key+2):0;
    if(rs){
        int i=(int)more[slot2(rs)]-1;
        if(i>=0&&((xflags[i]>>16)&31)==chr)return i;
    }
    if(build!=37||!pos)return -1;
    u32 a=0,b=extras;
    while(a<b){
        u32 j=(a+b)/2,c=(xflags[j]>>16)&31;
        if(c<chr||(c==chr&&xpos[j]<pos))a=j+1;else b=j;
    }
    return a<extras&&((xflags[a]>>16)&31)==chr&&xpos[a]==pos?(int)a:-1;
}
// Copies of allele b, or -1 if the alleles do not fit on either strand.
static int count(u32 f,int x,int y){
    int a=(f>>21)&3,b=(f>>23)&3;
    if(x!=a&&x!=b){x=3-x;y=3-y;}
    return (x!=a&&x!=b)||(y!=a&&y!=b)?-1:(x==b)+(y==b);
}
static void keep(u8 *call,int g){
    if(*call==3)*call=g;
    else if(*call<3&&*call!=g){*call=4;}
}
static void parse(void){
    line[len]=0;len=0;
    if(skip){skip=0;return;}
    char *s=line;
    if((u8)s[0]==239&&(u8)s[1]==187&&(u8)s[2]==191)s+=3;
    if(*s=='#'){
        if(prefix(s,"##fileformat=vcf")||prefix(s,"#chrom\t"))vcf=1;
        if(prefix(s,"#chrom\t")){
            int tabs=0;for(;*s;s++)tabs+=*s=='\t';
            if(tabs!=9)bad=1;
        }
        if(has(s,"build 37")||has(s,"grch37")||has(s,"hg19"))build=37;
        if(has(s,"build 38")||has(s,"grch38")||has(s,"hg38"))build=38;
        return;
    }
    char *t[11];int m=0;
    while(*s&&m<11){
        while(*s&&(*s<=' '||*s=='"'||*s==','||*s==';'))s++;
        if(!*s)break;
        t[m++]=s;
        while(*s&&*s>' '&&*s!='"'&&*s!=','&&*s!=';' )s++;
        if(vcf){ // VCF INFO and ALT fields can contain semicolons and commas.
            while(*s&&*s!='\t'&&*s!=' ')s++;
        }
        if(*s)*s++=0;
    }
    if((vcf&&m!=10)||(!vcf&&m!=4&&m!=5))return;
    char *c=t[vcf?0:1];
    if(prefix(c,"chr"))c+=3;
    u32 chr=number(c),pos=number(t[vcf?1:2]);
    if(!chr||chr>22||!pos)return;
    int x,y;
    if(vcf){
        char *g=t[9];
        if(!prefix(t[8],"gt")||(t[8][2]&&t[8][2]!=':')||t[3][1]||t[4][1]||
           (g[0]!='0'&&g[0]!='1')||(g[1]!='/'&&g[1]!='|')||
           (g[2]!='0'&&g[2]!='1')||(g[3]&&g[3]!=':'))return;
        x=base(*t[3+g[0]-'0']);y=base(*t[3+g[2]-'0']);
    }else if(m==5){
        if(t[3][1]||t[4][1])return;
        x=base(*t[3]);y=base(*t[4]);
    }else{
        if(!t[3][1]||t[3][2])return;
        x=base(t[3][0]);y=base(t[3][1]);
    }
    rows++;
    char *key=t[vcf?2:0];
    if(x>=0&&y>=0){
        int j=find2(chr,pos,key),g=j<0?-1:count(xflags[j],x,y);
        if(g>=0)keep(xcalls+j,g);
    }
    int i=find(chr,pos,key);if(i<0)return;
    seen[i]=1;
    if(x<0||y<0)return;
    if(vcf&&t[9][0]=='0'&&t[9][2]=='0')reference++;
    int g=count(map.sites[i].flags,x,y);
    if(g<0){invalid++;return;}
    if(calls[i]<3&&calls[i]!=g)conflict++;
    keep(calls+i,g);
}
API(feed) void feed(u32 n){
    if(n>BLOCK){bad=1;return;}
    for(u32 i=0;i<n;i++){
        char c=buffer[i];
        if(c=='\n'||c=='\r'){if(len||skip)parse();}
        else if(len<sizeof(line)-1)line[len++]=c;
        else skip=1;
    }
}
static double mag(double x){return x<0?-x:x;}
static double gain[25][50],rhs[50];
typedef struct { double second[25], normal[25]; } Refinement;
static int solve(double *y,int steps,Refinement *parts){
    double h[25][26],p[25],v[25],n[25];
    // Start with the uncorrected linear system.
    for(int i=0;i<25;i++){
        for(int j=0;j<25;j++)h[i][j]=(i==j)-gain[j][i]-gain[j][i+25];
        h[i][25]=rhs[i]+rhs[i+25];
    }
    for(int i=0;i<25;i++){
        int pivot=i;
        for(int u=i+1;u<25;u++)if(mag(h[u][i])>mag(h[pivot][i]))pivot=u;
        if(mag(h[pivot][i])<1e-12)return 0;
        for(int c=i;c<=25;c++){double x=h[pivot][c];h[pivot][c]=h[i][c];h[i][c]=x;}
        for(int j=i+1;j<25;j++){
            double f=h[j][i]/h[i][i];
            for(int c=i;c<=25;c++)h[j][c]-=f*h[i][c];
        }
    }
    for(int i=24;i>=0;i--){
        double z=h[i][25];
        for(int j=i+1;j<25;j++)z-=h[i][j]*y[j];
        y[i]=z/h[i][i];
    }
    // Correct the size of the vector, once or until it settles.
    for(int step=0;step<steps;step++){
        double dot=0,norm=0,change=0;
        for(int i=0;i<25;i++){
            p[i]=rhs[i];v[i]=rhs[25+i];
            for(int j=0;j<25;j++){
                p[i]+=y[j]*gain[j][i];v[i]+=y[j]*gain[j][i+25];
            }
            n[i]=p[i]/map.eigen[i];dot+=n[i]*v[i];norm+=n[i]*n[i];
        }
        if(!(norm>1e-24))return 0;
        for(int i=0;i<25;i++){
            double z=p[i]+v[i]-n[i]*dot/norm;
            if(parts && step==0){
                parts->second[i]=v[i];
                parts->normal[i]=-n[i]*dot/norm;
            }
            if(!(mag(z)<2))return 0;
            change+=mag(y[i]-z);y[i]=z;
        }
        if(change<1e-10)return 1;
    }
    return steps==1;
}
// One observed call adds its weights b times (call - expected), where the
// expected call is e[0] + e[1..25] * coordinates.
static double sum[26][25];
static void observe(double call,const double *e,const double *b){
    for(int j=0;j<26;j++){
        double z=j?-e[j]:call-e[0];
        for(int c=0;c<25;c++)sum[j][c]+=z*b[c];
    }
}
static double ramp(double x){
    return x<0 ? 0 : (x>1 ? 1 : x);
}
static double smaller(double a,double b){return a<b?a:b;}

// All inputs here are summaries of the file being projected. The second
// matrix, the normal component and the gap adjustment have distinct weights.
// Only allow an outward correction if the second matrix pulls inward,
// normalization opposes it and the net movement is still inward.
static void calibrate(double *y,const Refinement *p,const double *gap,double coverage){
    const double weight[2][3]={
        {0.03297849040434748,-0.17871778159055182,0.18293688503438071},
        {0.,-0.20027264099875045,0.1106807838277627}
    };
    double norm=0, inward=0, outward=0, total=0;
    for(int j=15;j<25;j++)norm+=y[j]*y[j];
    double r=__builtin_sqrt(norm);
    if(r>0.050){
        for(int j=15;j<25;j++){
            double u=y[j]/r;
            inward-=p->second[j]*u;
            outward+=p->normal[j]*u;
            total-=(p->second[j]+p->normal[j]+gap[j])*u;
        }
    }
    double confidence=ramp((r-0.050)/0.015)*ramp((coverage-0.85)/0.05)
                    *ramp((smaller(inward,outward)-0.001)/0.001);
    double expansion=r>0 ? confidence*smaller(0.07,0.005/r)*ramp(total/0.0005) : 0;
    for(int j=5;j<25;j++){
        const double *w=weight[j>=15];
        double d=w[0]*p->second[j]+w[1]*p->normal[j]+w[2]*gap[j];
        y[j]+=(1-confidence)*d+(j>=15 ? expansion*y[j] : 0);
    }
}
// exp(-x) for nonnegative x. Terms smaller than exp(-45) can be skipped.
static double decay(double x){
    if(x>=45)return 0;
    x*=-1./256.;
    double s=1.;
    for(int k=11;k;k--)s=1.+s*x/k;
    for(int k=0;k<8;k++)s*=s;
    return s;
}
static void field(const double *p,double *shift){
    double x[25],f[26]={0};
    for(int i=0;i<25;i++)x[i]=p[i]/extension.scale[i];
    for(int n=0;n<128;n++){
        double d[26]={1},r=0;
        for(int i=0;i<25;i++){
            d[i+1]=x[i]-extension.centre[n][i];
            r+=d[i+1]*d[i+1];
        }
        double k=decay(.5*r);
        if(k==0)continue;
        for(int j=0;j<26;j++){
            double mult=d[j]*k;
            for(int i=0;i<26;i++)f[i]+=mult*extension.coeff[n][j][i];
        }
    }
    double weight=f[0]>0?f[0]/(f[0]+extension.radius):0.;
    for(int i=0;i<25;i++)shift[i]+=extension.strength*weight*f[i+1];
}

static void subtractProjection(double *v,const double *axis){
    double dot=0;
    for(int j=0;j<25;j++)dot+=v[j]*axis[j];
    for(int j=0;j<25;j++)v[j]-=dot*axis[j];
}
// Estimate the residual from observed markers only. Keep the component
// perpendicular to both coverage directions, computed for this same file.
static void refineDense(const double *initial,double *y,u32 native){
    double sum[3][25]={{0}};
    u32 r=0;
    for(u32 i=0;i<M;i++){
        Site *s=map.sites+i;
        if(!(s->flags&NATIVE))continue;
        u32 q=r++;
        if(calls[i]>=3)continue;
        double x=(calls[i]-(double)s->mean)*s->inv-map.scale[q/128][50]*map.weights[q][50];
        double a=x,b=x;
        for(int j=0;j<25;j++){
            double w=map.scale[q/128][51+j]*map.weights[q][51+j];
            a-=initial[j]*w;
            b-=y[j]*w;
        }
        for(int t=0;t<3;t++){
            const Weights *w=&correction.w[t];
            for(int j=0;j<25;j++)sum[t][j]+=(t?b:a)*(w->scale[q/32][j]*w->effect[q][j]);
        }
    }
    double factor=(double)P/native;
    for(int t=1;t<=2;t++){
        double norm=0;
        for(int j=0;j<25;j++)norm+=sum[t][j]*sum[t][j];
        // A zero filter can leave a small residual after 8-bit rounding.
        // Never turn rounding noise into a unit vector.
        double scale=norm*factor*factor>4e-8 ? 1./__builtin_sqrt(norm) : 0.;
        for(int j=0;j<25;j++)sum[t][j]*=scale;
        if(t==1)subtractProjection(sum[2],sum[1]);
        subtractProjection(sum[0],sum[t]);
    }
    for(int j=0;j<25;j++)y[j]+=factor*sum[0][j];
}

static int project(int k){
    const Table *t=k<0||table[k]<0?NULL:tables+table[k];
    double y[25];
    memset(gain,0,sizeof(gain));memset(sum,0,sizeof(sum));memcpy(rhs,map.bias,sizeof(rhs));
    u32 r=0,native=0;
    for(u32 i=0;i<M;i++){
        Site *s=map.sites+i;
        if(!(s->flags&NATIVE))continue;
        // The weights of a chip already stand in for core markers off its list.
        if(t&&!bit(t->core,r))calls[i]=3;
        float w[76];for(int c=0;c<76;c++)w[c]=map.scale[r/128][c]*map.weights[r][c];
        r++;
        int missing=calls[i]>=3;
        native+=!missing;
        double z=missing?w[50]:(calls[i]-(double)s->mean)*s->inv;
        for(int c=0;c<50;c++)rhs[c]+=z*w[c];
        if(missing)for(int j=0;j<25;j++)for(int c=0;c<50;c++)gain[j][c]+=(double)w[51+j]*w[c];
    }
    if(!native||!solve(y,300,NULL))return 0;

    // Compare each call with the one expected from the point above. The average
    // disagreement estimates the shift for ancestries missing from the first fit.
    double shift[25]={0};
    int useDense=!t && native*10>=9*P;
    u32 a=0;
    r=0;
    for(u32 i=0;i<M;i++){
        Site *s=map.sites+i;
        if(!(s->flags&NATIVE))continue;
        u32 q=r++;
        int listed=t&&bit(t->core,q);
        u32 at=a;a+=listed;
        if(calls[i]>=3)continue;
        double x=(calls[i]-(double)s->mean)*s->inv,z=x,e[26],b[25];
        for(int j=0;j<26;j++){
            e[j]=map.scale[q/128][50+j]*map.weights[q][50+j];
            z-=(j?y[j-1]:1)*e[j];
        }
        for(int j=0;j<25;j++){
            double w=gaps.scale[q/32][j]*gaps.effect[q][j];
            if(useDense){
                double v=extension.gaps.scale[q/32][j]*extension.gaps.effect[q][j];
                w+=extension.blend*(v-w);
            }
            shift[j]+=z*w;
        }
        if(listed){row(&t->native,at,b);observe(x,e,b);}
    }

    // Fill the gaps of a chip from all its markers, together with the coordinates.
    if(t)for(u32 i=0,n=0;i<extras;i++){
        if(!(xflags[i]>>(t-tables)&1))continue;
        u32 at=n++;
        if(xcalls[i]>=3)continue;
        double e[26],b[25];
        row(&expected,i,e);row(&t->extra,at,b);observe(xcalls[i],e,b);
    }
    for(int c=0;c<50;c++){
        rhs[c]+=sum[0][c%25]/2;
        for(int j=0;j<25;j++)gain[j][c]+=sum[j+1][c%25]/2;
    }

    // Apply the size correction once, unless the file covers too few core markers.
    Refinement parts;
    int single=t||native>=.2*P;
    if(!solve(result,single?1:300,&parts))return 0;
    for(int j=0;j<25;j++)shift[j]/=native;
    double initial[25];
    if(useDense){
        memcpy(initial,result,sizeof(initial));
        field(result,shift);
    }
    for(int j=0;j<25;j++)result[j]+=shift[j];
    // The chip tables change both terms of the solve. Keep their original calibration.
    if(single && !t)calibrate(result,&parts,shift,(double)native/P);
    if(useDense)refineDense(initial,result,native);
    for(int j=0;j<25;j++)if(!(mag(result[j])<2))return 0;
    return 1;
}
API(finish) int finish(void){
    if(len)parse();
    u32 cnt=0,nat=0,typed=0,core=0,het=0;
    for(int i=0;i<M;i++){
        u32 f=map.sites[i].flags;
        if(calls[i]<3){cnt++;nat+=!!(f&NATIVE);het+=calls[i]==1;}
        if(!seen[i])continue;
        typed++;core+=!!(f&NATIVE);
        for(int j=0;j<K;j++)used[j]+=(f>>j)&1;
        used[K]+=bit(living,i);
    }
    int best=-1,alt=-1;
    double fit=0,next=0;
    for(int j=0;j<=K;j++){
        double z=2.*used[j]/(typed+size[j]);
        if(z>fit){next=fit;alt=best;fit=z;best=j;}
        else if(z>next){next=z;alt=j;}
    }
    int k=fit>=.86?best:-1;
    if(nat>.95*P&&fit<.94)k=-1;
    stats[0]=rows;stats[1]=cnt;stats[2]=nat;stats[3]=k<0?(nat>=.90*P?0:K+2):k+1;
    stats[4]=fit;stats[5]=k>=0&&fit-next<.01?alt+1:0;stats[6]=conflict;stats[7]=invalid;
    stats[8]=typed;stats[9]=het;
    if(!ready||bad)return 1;
    if(nat<50000)return 2;
    if(conflict*1000>cnt||invalid*50>cnt)return 3;
    if(vcf&&reference<cnt*.01)return 7;
    if(het<cnt*.08||het>cnt*.55)return 4;
    if(core>nat*1.25)return 5;
    return project(k)?0:6;
}
