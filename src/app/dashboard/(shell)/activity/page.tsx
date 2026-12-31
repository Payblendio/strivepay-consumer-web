import {ActivityPage} from "@/components/activity-page";
import {TransactionRealtimeRefresh} from "@/components/transaction-realtime-refresh";
import {activityFeedTrade,validActivityFeed,type ActivityFeed} from "@/lib/activity-feed";
import {accountScopeHeaders,backendJson,requireDashboardCustomer,resolveDashboardAccountScope} from "@/lib/dashboard-access";

type Search={page?:string;size?:string;direction?:string;status?:string};

function clampPage(value:string|undefined){
  const number=Number(value??"0");
  return Number.isFinite(number)&&number>=0?Math.floor(number):0;
}

function clampSize(value:string|undefined){
  const allowed=new Set([10,25,50]);
  const number=Number(value??"10");
  if(!Number.isFinite(number))return 10;
  const size=Math.floor(number);
  return allowed.has(size)?size:10;
}

export default async function ActivityDashboardPage({searchParams}:{searchParams:Promise<Search>}){
  const params=await searchParams;
  const {token,customer}=await requireDashboardCustomer("/dashboard/activity");
  const scope=await resolveDashboardAccountScope(customer);
  const page=clampPage(params.page);
  const size=clampSize(params.size);
  const directionRaw=(params.direction||"ALL").toUpperCase();
  const direction=directionRaw==="BUY"||directionRaw==="FIAT_TO_CRYPTO"?"BUY"
    :directionRaw==="SELL"||directionRaw==="CRYPTO_TO_FIAT"?"SELL"
    :"ALL";
  const status=(params.status||"ALL").toUpperCase();
  const query=new URLSearchParams({
    page:String(page),
    size:String(size),
    ...(direction!=="ALL"?{direction}:{}),
    ...(status!=="ALL"?{status}:{}),
  });
  const feed=await backendJson<ActivityFeed>(token,`/v1/activity?${query.toString()}`,accountScopeHeaders(scope));
  const available=feed.ok&&validActivityFeed(feed.value);
  const items=available?feed.value!.items.map(activityFeedTrade):[];
  const total=typeof feed.value?.total==="number"?feed.value.total:0;
  const resolvedPage=typeof feed.value?.page==="number"?feed.value.page:page;
  const resolvedSize=typeof feed.value?.size==="number"?feed.value.size:size;
  const statuses=["ALL",...(Array.isArray(feed.value?.statuses)?feed.value.statuses:[])];

  return <><TransactionRealtimeRefresh scope={scope}/><ActivityPage
    trades={items}
    tradeDataAvailable={available}
    loadStatus={feed.status}
    page={resolvedPage}
    size={resolvedSize}
    total={total}
    direction={direction}
    status={status}
    statuses={statuses}
  /></>;
}
