# Dev-only: screenshots of operator portals with throw-away fixtures (never part of the app).
# Usage: python3 shots_ops.py <outdir>   (vite dev server must be running on :5199)
import sys, json, time, os
from playwright.sync_api import sync_playwright
out=sys.argv[1]; os.makedirs(out,exist_ok=True)
WH={"id":"w1","name":"Sample Storage Hub","city":"Lahore","province":"Punjab","isVerified":True,"isActive":True,"type":"COVERED","address":"GT Road","totalCapacityTons":5000,"pricePerTonMonth":1200,"minDurationDays":30,"commoditiesAccepted":["Rice","Wheat"],"ratesByCommodity":{"Rice":1300},"insuranceAvailable":False}
BK=[{"id":"b1","bookingReference":"BK-1001","status":"REQUESTED","commodity":"Rice","variety":"Super Basmati","quantityTons":40,"entryDate":"2026-11-02","depositor":{"profile":{"fullName":"Karim Foods","city":"Lahore"}}},
    {"id":"b2","bookingReference":"BK-1000","status":"ACTIVE","commodity":"Wheat","quantityTons":25,"entryDate":"2026-10-20","depositor":{"profile":{"fullName":"Al-Noor Traders","city":"Multan"}},"invoice":{"id":"i1","invoiceNumber":"INV-7","status":"UNPAID"},"gateOutPasses":[],"receipt":{"lien":{"status":"ACTIVE","bankName":"Sample Bank","loanAmount":900000,"id":"l1"}}}]
AG={"agency":{"id":"a1","name":"Sample Lab","city":"Lahore","province":"Punjab","isVerified":True,"rating":4.5,"reviewCount":3},"stats":{"totalRequests":12,"pendingRequests":3,"completedRequests":9},
    "recentRequests":[{"id":"t1","status":"REQUESTED","servicesRequested":["Moisture","Broken %"],"fee":4500,"requestNumber":"TR-1","requester":{"profile":{"fullName":"Karim Foods","city":"Lahore"}}},{"id":"t2","status":"IN_PROGRESS","servicesRequested":["Full Panel"],"fee":9000,"requestNumber":"TR-2","requester":{"profile":{"fullName":"Al-Noor Traders","city":"Multan"}}}]}
PR={"provider":{"id":"p1","companyName":"Sample Logistics","coverageProvinces":["Punjab","Sindh"],"isVerified":True,"rating":4.2,"reviewCount":5},"stats":{"totalRequests":8,"pendingRequests":2,"deliveredRequests":6}}
def mk(role,payload_url,payload):
    def h(route, request):
        u=request.url
        j=lambda b: route.fulfill(status=200,content_type='application/json',body=json.dumps(b))
        if '/auth/refresh' in u: return j({"accessToken":"t"})
        if '/auth/me' in u: return j({"id":"u1","role":role,"kycStatus":"APPROVED","profile":{"fullName":"Operator"}})
        if '/users/profile' in u: return j({"kycStatus":"APPROVED","profile":{"fullName":"Operator"}})
        if payload_url in u: return j(payload)
        if 'notifications' in u: return j({"unread":0,"count":0,"items":[],"data":[]})
        return j([])
    return h
CASES=[('warehouse','/warehouse-portal','/warehouse/dashboard/operator',{"warehouse":WH,"warehouses":[WH],"stats":{"totalBookings":2,"activeReceipts":1,"usedCapacityTons":25,"availableCapacityTons":4975,"totalRevenue":150000},"recentBookings":BK},['overview','invoices','listing']),
       ('testing_agency','/testing-portal','/testing/my-agency',AG,['x']),
       ('transporter','/transport-portal','/transport/my-provider',PR,['x'])]
with sync_playwright() as p:
    b=p.chromium.launch()
    for role,path,url,payload,tabs in CASES:
        for name,vp in (('desktop',{'width':1360,'height':900}),('mobile',{'width':390,'height':844})):
            ctx=b.new_context(viewport=vp); pg=ctx.new_page()
            pg.on('pageerror',lambda e: print('PAGEERR',str(e)[:300]))
            pg.route('http://localhost:3000/**',mk(role,url,payload))
            for t in tabs:
                pg.goto(f'http://localhost:5199{path}'+('' if t=='x' else f'?tab={t}'),wait_until='networkidle'); time.sleep(0.8)
                pg.screenshot(path=f"{out}/{role}_{name}_{t}.png",full_page=True)
            ctx.close()
    b.close()
