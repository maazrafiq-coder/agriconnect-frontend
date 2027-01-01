# Dev-only audit: every route x width -> horizontal overflow, console/page errors, axe-core violations.
# Usage: python3 audit.py <axe.min.js path> [outjson]   (vite dev server must be on :5199; fixtures are throw-away)
import sys, json, time
from playwright.sync_api import sync_playwright
AXE=open(sys.argv[1]).read(); OUT=sys.argv[2] if len(sys.argv)>2 else None
WH={"id":"w1","name":"Sample Storage Hub","city":"Lahore","province":"Punjab","isVerified":True,"isActive":True,"type":"COVERED","address":"GT Road","totalCapacityTons":5000,"pricePerTonMonth":1200,"minDurationDays":30,"commoditiesAccepted":["Rice"],"ratesByCommodity":{},"insuranceAvailable":False}
BK=[{"id":"b1","bookingReference":"BK-1","status":"REQUESTED","commodity":"Rice","quantityTons":40,"entryDate":"2026-11-02","depositor":{"profile":{"fullName":"Karim Foods","city":"Lahore"}}}]
U=[{"id":"u1","agriConnectId":"AGC-1","phoneNumber":"+923001234567","role":"BUYER","kycStatus":"SUBMITTED","isActive":True,"profile":{"fullName":"Karim Foods","city":"Lahore"}}]
PROD={"id":"p0","name":"Super Basmati 1121","status":"ACTIVE","askingPrice":285,"unit":"kg","quantity":9000,"category":"RICE","seller":{"id":"s1","kycStatus":"APPROVED","profile":{"fullName":"Al-Noor Traders","city":"Multan"}},"locationCity":"Multan","city":"Multan","province":"Punjab","media":[],"riceDetails":{"stage":"MILLED_WHITE","variety":"1121 Basmati","moisturePct":12.5,"brokenPct":3,"grainLengthMm":7.4}}
FIX=[('/auth/refresh',{"accessToken":"t"}),
 ('notifications',{"unread":0,"count":0,"items":[],"data":[]}),
 ('warehouse/dashboard/operator',{"warehouse":WH,"warehouses":[WH],"stats":{"totalBookings":1,"activeReceipts":0,"usedCapacityTons":0,"availableCapacityTons":5000,"totalRevenue":0},"recentBookings":BK}),
 ('testing/my-agency',{"agency":{"id":"a1","name":"Sample Lab","city":"Lahore","province":"Punjab","isVerified":True},"stats":{"totalRequests":1,"pendingRequests":1,"completedRequests":0},"recentRequests":[{"id":"t1","status":"REQUESTED","servicesRequested":["Moisture"],"fee":4500,"requester":{"profile":{"fullName":"Karim"}}}]}),
 ('transport/my-provider',{"provider":{"id":"p1","companyName":"Sample Logistics","coverageProvinces":["Punjab"],"isVerified":True},"stats":{"totalRequests":1,"pendingRequests":1,"deliveredRequests":0}}),
 ('admin/users',{"data":U,"meta":{"total":1,"totalPages":1}}),('/users?',{"data":U,"meta":{"total":1,"totalPages":1}}),
 ('admin/products',{"data":[],"meta":{"total":0,"totalPages":1}}),('admin/orders',{"data":[],"meta":{"total":0}}),
 ('/products/p0',PROD),('/products',{"data":[PROD],"meta":{"total":1,"totalPages":1}}),
]
def mk(role):
    def h(route, request):
        u=request.url
        j=lambda b: route.fulfill(status=200,content_type='application/json',body=json.dumps(b))
        if '/auth/me' in u:
            if role=='guest': return route.fulfill(status=401,content_type='application/json',body='{}')
            return j({"id":"u1","role":role,"kycStatus":"APPROVED","profile":{"fullName":"Sample User"}})
        if '/auth/refresh' in u:
            # The app restores a session ONLY from a successful refresh that returns an accessToken
            # (then /auth/me). Returning [] here silently logs every portal audit out.
            if role=='guest': return route.fulfill(status=401,content_type='application/json',body='{}')
            return j({"accessToken":"audit-token"})
        if '/users/profile' in u: return j({"id":"u1","role":role,"agriConnectId":"AGC-9","kycStatus":"APPROVED","phoneNumber":"+923000000000","createdAt":"2026-01-01T00:00:00Z","profile":{"fullName":"Sample User","city":"Lahore"}})
        for k,v in FIX:
            if k in u: return j(v)
        return j([])
    return h
PAGES=[('guest','/'),('guest','/marketplace'),('guest','/product/p0'),('guest','/testing'),('guest','/transport'),('guest','/warehouse'),('guest','/help'),('guest','/disputes'),('guest','/contact'),('guest','/terms'),('guest','/track/x1'),
 ('buyer','/buyer'),('trader','/seller'),('buyer','/account'),('admin','/admin'),('admin','/admin?tab=users'),('warehouse','/warehouse-portal'),('testing_agency','/testing-portal'),('transporter','/transport-portal')]
WIDTHS=[360,390,768,1024,1360]
res=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    for role,path in PAGES:
        for w in WIDTHS:
            ctx=b.new_context(viewport={'width':w,'height':900}); pg=ctx.new_page()
            errs=[]
            pg.on('pageerror',lambda e: errs.append('pageerror: '+str(e)[:160]))
            pg.on('console',lambda m: errs.append('console: '+m.text[:160]) if m.type=='error' and 'Failed to load resource' not in m.text else None)
            pg.route('http://localhost:3000/**',mk(role))
            pg.route(lambda u: 'fonts.g' in u, lambda r: r.abort())
            pg.goto('http://localhost:5199'+path,wait_until='networkidle'); time.sleep(0.8)
            ov=pg.evaluate("()=>{const d=document.documentElement;const bad=[];document.querySelectorAll('body *').forEach(e=>{const r=e.getBoundingClientRect();if(r.width>0&&r.right>innerWidth+1&&getComputedStyle(e).position!=='fixed'){let a=e,clip=false;while(a=a.parentElement){const o=getComputedStyle(a).overflowX;if(o==='auto'||o==='scroll'||o==='hidden'){clip=true;break}}if(!clip)bad.push(e.tagName+'.'+(e.className||'').toString().slice(0,30)+' '+Math.round(r.right))}});return {sw:d.scrollWidth,iw:innerWidth,bad:bad.slice(0,3)}}")
            landed=pg.url.replace('http://localhost:5199','') or '/'
            errstate=pg.locator("text=Couldn't load").count()+pg.locator('[role=alert]').count()
            axe=None
            if w in (390,1360):
                pg.evaluate(AXE)
                axe=pg.evaluate("async()=>{const r=await axe.run(document,{resultTypes:['violations']});return r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,ex:(v.nodes[0].target||[]).join(' ').slice(0,90)}))}")
            res.append({'role':role,'path':path,'w':w,'overflow':ov['sw']>ov['iw']+1,'bad':ov['bad'],'errs':errs[:3],'errstate':errstate,'landed':landed,'axe':axe})
            ctx.close()
    b.close()
if OUT: json.dump(res,open(OUT,'w'),indent=1)
bad=[r for r in res if r['overflow'] or r['bad'] or r['errs']]
print('pages x widths:',len(res),'| with overflow/errors:',len(bad))
print('redirected away from requested path:',sorted({(r['role'],r['path'],r['landed']) for r in res if r['role']!='guest' and r['landed'].split('?')[0]!=r['path'].split('?')[0]}))
print('visible error states:',sorted({(r['role'],r['path']) for r in res if r['errstate']}))
for r in bad: print(r['role'],r['path'],r['w'],'OVERFLOW' if r['overflow'] else '',r['bad'],r['errs'])
agg={}
for r in res:
    for v in (r['axe'] or []):
        k=(v['id'],v['impact']); a=agg.setdefault(k,{'n':0,'pages':set(),'ex':v['ex']}); a['n']+=v['n']; a['pages'].add(r['path'])
for (i,im),a in sorted(agg.items(),key=lambda x:-x[1]['n']): print('AXE',im,i,a['n'],sorted(a['pages'])[:5],a['ex'])
