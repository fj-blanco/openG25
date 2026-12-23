// OpenG25. All offsets refer to little-endian arrays in WebAssembly memory.
#include <stdint.h>
#include <stddef.h>
#define M 678540
#define P 299820
#define K 15
#define BLOCK 65536
#define H (1u<<21)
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
    float scale[(M+127)/128][9];
    int16_t centre[M][9];
} Centre;
typedef struct {
    u32 tag,length,kits,pad;
    float scale[(P+31)/32][25];
    int8_t effect[P][25];
} Gaps;
typedef struct { float (*scale)[25]; int8_t (*data)[25]; } Local;
static Map map;
static u8 arrays[88494300] __attribute__((aligned(8)));
static u8 local[82182960] __attribute__((aligned(8)));
static Gaps gaps;
static double factors[K][3][25];
static Local ld[K], delta[K][5];
static float (*anchor[K])[5];
static u32 lookup[H], size[K], used[K], dcount[K];
static u8 buffer[BLOCK], calls[M], seen[M];
static double result[25], stats[10];
static char line[8192];
static u32 len,skip,vcf,bad,rows,conflict,invalid,build,ready,reference;
void *memset(void *p,int c,size_t n){u8 *x=p;while(n--)*x++=c;return p;}
void *memcpy(void *p,const void *q,size_t n){u8 *x=p;const u8 *y=q;while(n--)*x++=*y++;return p;}

API(address) void *address(int index){
    void *p[]={&map,arrays,local,factors,&gaps,buffer,result,stats};
    return index>=0&&index<8?p[index]:NULL;
}
API(length) u32 length(int index){
    u32 sizes[]={sizeof(map),sizeof(arrays),sizeof(local),sizeof(factors),sizeof(gaps),sizeof(buffer),sizeof(result),sizeof(stats)};
    return index>=0&&index<8?sizes[index]:0;
}
static u32 slot(u32 rs){
    u32 j=(rs*2654435761u)>>(32-21);
    while(lookup[j]&&map.sites[lookup[j]-1].rs!=rs)j=(j+1)&(H-1);
    return j;
}
static u8 *unpack(Local *x,u8 *p,u32 n){
    x->scale=(void *)p;
    p+=((n+31)/32)*25*4;
    x->data=(void *)p;
    return p+((n*25+3)&~3u);
}
API(start) int start(void){
    if(ready)return 1;
    Centre *c=(void *)arrays;
    if(map.tag!=0x3147504f||map.length!=M||map.native!=P||map.kits!=K||
       c->tag!=0x3141444c||c->length!=M||c->kits!=K||
       gaps.tag!=0x31504147||gaps.length!=P)return 0;
    u32 count=0;
    for(u32 i=0;i<M;i++){
        Site s=map.sites[i];
        if(s.rs)lookup[slot(s.rs)]=i+1;
        if(s.flags&NATIVE)count++;
        for(int k=0;k<K;k++)if(s.flags&(1u<<k)){
            size[k]++;dcount[k]+=!!(s.flags&NATIVE);
        }
    }
    if(count!=P)return 0;
    u8 *a=arrays+sizeof(Centre),*l=local;
    for(int k=0;k<K;k++){
        if(a+4>arrays+sizeof(arrays)||l+4>local+sizeof(local))return 0;
        u32 n=*(u32*)a, r=*(u32*)l;a+=4;l+=4;
        if(n){
            if(n!=size[k])return 0;
            a=unpack(ld+k,a,n);
        }
        if(r){
            if(!n||r!=dcount[k])return 0;
            anchor[k]=(void*)l;l+=100;
            for(int j=0;j<5;j++)l=unpack(&delta[k][j],l,r);
        }
    }
    return ready=(a==arrays+sizeof(arrays)&&l==local+sizeof(local));
}
API(clear) void clear(void){
    memset(calls,3,M);memset(seen,0,M);memset(stats,0,sizeof(stats));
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
    int i=find(chr,pos,t[vcf?2:0]);if(i<0)return;
    u32 f=map.sites[i].flags;
    seen[i]=1;
    if(x<0||y<0)return;
    if(vcf&&t[9][0]=='0'&&t[9][2]=='0')reference++;
    int a=(f>>21)&3,b=(f>>23)&3;
    if(x!=a&&x!=b){x=3-x;y=3-y;}
    if((x!=a&&x!=b)||(y!=a&&y!=b)){invalid++;return;}
    int g=(x==b)+(y==b);
    if(calls[i]==3)calls[i]=g;
    else if(calls[i]<3&&calls[i]!=g){calls[i]=4;conflict++;}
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
static int project(int k){
    double gain[25][50]={0},rhs[50],y[25],v[25],p[25],n[25];
    memcpy(rhs,map.bias,sizeof(rhs));
    u32 r=0,seen_native=0;
    for(u32 i=0;i<M;i++){
        Site *s=map.sites+i;
        if(!(s->flags&NATIVE))continue;
        float w[76];for(int c=0;c<76;c++)w[c]=map.scale[r/128][c]*map.weights[r][c];
        r++;
        int missing=calls[i]>=3;
        seen_native+=!missing;
        double z=missing?w[50]:(calls[i]-(double)s->mean)*s->inv;
        for(int c=0;c<50;c++)rhs[c]+=z*w[c];
        if(missing)for(int j=0;j<25;j++)for(int c=0;c<50;c++)gain[j][c]+=(double)w[51+j]*w[c];
    }
    // Start the masked solve with the uncorrected linear system.
    double h[25][26];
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
    double once[25];
    for(int step=0;step<300;step++){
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
            if(!(mag(z)<2))return 0;
            change+=mag(y[i]-z);y[i]=z;
        }
        if(!step)memcpy(once,y,sizeof(once));
        if(change<1e-10)break;
        if(step==299)return 0;
    }
    // Apply the size correction once, unless the file covers too few core markers.
    memcpy(result,seen_native>=.2*P?once:y,sizeof(result));

    // Compare each call with the one expected from the point above. The average
    // disagreement estimates the shift for ancestries missing from the first fit.
    double shift[25]={0};
    r=0;
    for(u32 i=0;i<M;i++){
        Site *s=map.sites+i;
        if(!(s->flags&NATIVE))continue;
        u32 q=r++;
        if(calls[i]>=3)continue;
        double z=(calls[i]-(double)s->mean)*s->inv;
        for(int j=0;j<26;j++)z-=(j?y[j-1]:1)*(map.scale[q/128][50+j]*map.weights[q][50+j]);
        for(int j=0;j<25;j++)shift[j]+=z*(gaps.scale[q/32][j]*gaps.effect[q][j]);
    }
    for(int j=0;j<25;j++)result[j]+=shift[j]/seen_native;
    if(k<0||!ld[k].data)return 1;

    // Add local marker predictions after removing the shared ancestry signal.
    Centre *cent=(void*)arrays;
    double score[3][25]={0},blend[5],total=0;
    if(anchor[k])for(int j=0;j<5;j++){
        double x=0;
        for(int u=0;u<5;u++){double d=y[u]-anchor[k][j][u];x+=50*d*d;}
        double e=1-(x<80?x:80)/1048576.;
        for(int u=0;u<20;u++)e*=e;
        blend[j]=e;total+=e;
    }
    int a=-1,b=-1,d=-1;
    for(u32 i=0;i<M;i++){
        Site *s=map.sites+i;
        int native=!!(s->flags&NATIVE);
        a+=native;
        if(!(s->flags&(1u<<k)))continue;
        b++;d+=native;
        if(calls[i]>=3)continue;
        double z=(calls[i]-(double)s->mean)*s->inv;
        if(native){
            for(int j=0;j<26;j++)z-=(j?y[j-1]:1)*(map.scale[a/128][50+j]*map.weights[a][50+j]);
        }else{
            for(int j=0;j<9;j++)z-=(j?y[j-1]:1)*(cent->scale[i/128][j]*cent->centre[i][j]);
        }
        for(int j=0;j<25;j++){
            score[0][j]+=z*(ld[k].scale[b/32][j]*ld[k].data[b][j]);
            if(native){
                score[1][j]+=z*(map.scale[a/128][j]*map.weights[a][j]+map.scale[a/128][25+j]*map.weights[a][25+j]);
                if(anchor[k])for(int u=0;u<5;u++){
                    Local l=delta[k][u];score[2][j]+=z*blend[u]/total*(l.scale[d/32][j]*l.data[d][j]);
                }
            }
        }
    }
    for(int j=0;j<25;j++)for(int u=0;u<3;u++)result[j]+=score[u][j]*factors[k][u][j];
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
    }
    int best=-1,alt=-1;
    double fit=0,next=0;
    for(int j=0;j<K;j++){
        double z=2.*used[j]/(typed+size[j]);
        if(z>fit){next=fit;alt=best;fit=z;best=j;}
        else if(z>next){next=z;alt=j;}
    }
    int k=fit>=.86?best:-1;
    if(nat>.95*P&&fit<.94)k=-1;
    stats[0]=rows;stats[1]=cnt;stats[2]=nat;stats[3]=k<0?(nat>=.90*P?0:16):k+1;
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
