import type {TradeItem} from "@/components/dashboard-route-copy";

export type ActivityFeedItem={
  id:string;
  kind?:"ORDER"|"RAMP"|"CONVERSION"|"FUNDING"|string;
  direction?:string;
  status:string;
  sourceAsset?:string|null;
  sourceAmount?:number|string|null;
  destinationAsset?:string|null;
  destinationAmount?:number|string|null;
  expectedDestinationAmount?:number|string|null;
  amountBasis?:"ACTUAL"|"ESTIMATED"|"UNKNOWN";
  reviewRequired?:boolean;
  createdAt:string;
  updatedAt?:string|null;
};

export type ActivityFeed={
  page:number;
  size:number;
  total:number;
  items:ActivityFeedItem[];
  statuses?:string[];
};

export function activityFeedTrade(item:ActivityFeedItem):TradeItem{
  const actual=item.amountBasis==="ACTUAL";
  const direction=item.direction==="NGN_TO_CRYPTO"?"FIAT_TO_CRYPTO":item.direction==="CRYPTO_TO_NGN"?"CRYPTO_TO_FIAT":item.direction;
  return {
    id:item.id,status:item.status,createdAt:item.createdAt,updatedAt:item.updatedAt??undefined,
    direction:item.kind==="BANK_DEBIT"?"BANK_DEBIT":direction,sourceAsset:item.sourceAsset??undefined,sourceAmount:item.sourceAmount??undefined,
    destinationAsset:item.destinationAsset??undefined,
    deliveredAmount:actual?item.destinationAmount:null,
    quotedDestinationAmount:item.expectedDestinationAmount??(item.amountBasis==="ESTIMATED"?item.destinationAmount??undefined:undefined),
    destinationAmountBasis:item.amountBasis??(item.expectedDestinationAmount!=null?"ESTIMATED":"UNKNOWN"),
    reviewRequired:item.reviewRequired,
    activityKind:item.kind==="BANK_DEBIT"?"BANK_DEBIT":item.kind==="ORDER"?"ORDER":"DIRECT",
  };
}

export type ActivitySummary={generatedAt:string;days:number;timezone:"UTC";total:number;fundingRequests:number;daily:Array<{day:string;buy:number;sell:number;fundingRequests:number}>};
export function validActivitySummary(value:unknown):value is ActivitySummary{
  if(!value||typeof value!=="object")return false;
  const summary=value as Partial<ActivitySummary>;
  return typeof summary.generatedAt==="string"&&Number.isFinite(Date.parse(summary.generatedAt))&&summary.timezone==="UTC"
    &&Number.isInteger(summary.days)&&Number(summary.days)>0&&Number.isInteger(summary.total)&&Number(summary.total)>=0&&Number.isInteger(summary.fundingRequests)&&Number(summary.fundingRequests)>=0
    &&Array.isArray(summary.daily)&&summary.daily.length===summary.days
    &&summary.daily.every(item=>item&&/^\d{4}-\d{2}-\d{2}$/.test(item.day)&&Number.isFinite(Date.parse(`${item.day}T00:00:00Z`))&&Number.isInteger(item.buy)&&item.buy>=0&&Number.isInteger(item.sell)&&item.sell>=0&&Number.isInteger(item.fundingRequests)&&item.fundingRequests>=0)
    &&new Set(summary.daily.map(item=>item.day)).size===summary.daily.length;
}

export function validActivityFeed(value:unknown):value is ActivityFeed{
  if(value==null||typeof value!=="object")return false;
  const feed=value as Partial<ActivityFeed>;
  return Number.isInteger(feed.page)&&Number(feed.page)>=0&&Number.isInteger(feed.size)&&Number(feed.size)>0
    &&Number.isInteger(feed.total)&&Number(feed.total)>=0&&Array.isArray(feed.items)
    &&feed.items.every(item=>item!=null&&typeof item.id==="string"&&typeof item.status==="string"&&typeof item.createdAt==="string");
}
