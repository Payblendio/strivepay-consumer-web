import {ActivityDetailPage} from "@/components/activity-detail-page";
import {TransactionRealtimeRefresh} from "@/components/transaction-realtime-refresh";
import {
  tradesFromConversions,
  type ConversionItem,
  type TimelineEvent,
  type TradeItem,
} from "@/components/dashboard-route-copy";
import {accountScopeHeaders,backendJson,requireDashboardCustomer,resolveDashboardAccountScope} from "@/lib/dashboard-access";
import {redirect} from "next/navigation";
import {rampDetailTrade,type RampActivityDetail} from "@/lib/ramp-activity";

type Params={params:Promise<{id:string}>};

type DirectTimeline={id:string;status:string;eventSubtype?:string|null;occurredAt:string};
function mapDirectTimeline(events:DirectTimeline[]):TimelineEvent[]{
  return events.map(event=>({
    id:event.id,
    fromStatus:null,
    toStatus:event.status||event.eventSubtype||"UPDATED",
    occurredAt:event.occurredAt,
  }));
}

export default async function ActivityDetailDashboardPage({params}:Params){
  const {id}=await params;
  const {token,customer}=await requireDashboardCustomer(`/dashboard/activity/${id}`);
  const scope=await resolveDashboardAccountScope(customer);
  const headers=accountScopeHeaders(scope);

  const [tradeResponse,timelineResponse]=await Promise.all([
    backendJson<TradeItem>(token,`/v1/transactions/${encodeURIComponent(id)}`,headers),
    backendJson<TimelineEvent[]>(token,`/v1/transactions/${encodeURIComponent(id)}/timeline`,headers),
  ]);

  if(tradeResponse.ok&&tradeResponse.value?.id){
    return <><TransactionRealtimeRefresh scope={scope}/><ActivityDetailPage
      trade={tradeResponse.value}
      timeline={Array.isArray(timelineResponse.value)?timelineResponse.value:[]}
      available
    /></>;
  }

  const [directResponse,directTimeline]=await Promise.all([
    backendJson<RampActivityDetail>(token,`/v1/account-activity/${encodeURIComponent(id)}`,headers),
    backendJson<DirectTimeline[]>(token,`/v1/account-activity/${encodeURIComponent(id)}/timeline`,headers),
  ]);
  const direct=directResponse.ok&&directResponse.value?.id?rampDetailTrade(directResponse.value):null;
  if(direct){
    return <><TransactionRealtimeRefresh scope={scope}/><ActivityDetailPage trade={direct} supportKind="RAMP" timeline={mapDirectTimeline(Array.isArray(directTimeline.value)?directTimeline.value:[])} available/></>;
  }

  const [conversionResponse,conversionTimeline]=await Promise.all([
    backendJson<ConversionItem>(token,`/v1/conversions/${encodeURIComponent(id)}`,headers),
    backendJson<DirectTimeline[]>(token,`/v1/conversions/${encodeURIComponent(id)}/timeline`,headers),
  ]);
  const conversion=conversionResponse.ok&&conversionResponse.value?.id?tradesFromConversions([conversionResponse.value])[0]:null;
  if(!conversion){
    const funding=await backendJson<{id:string;status:string;sourceAsset:string;sourceAmount:number|string;bankName?:string;accountMask?:string;createdAt:string;updatedAt?:string;reviewRequired?:boolean;note?:string;canonicalActivityId?:string}>(token,`/v1/activity/bank-debits/${encodeURIComponent(id)}`,headers);
    if(funding.ok&&funding.value?.id){
      const value=funding.value;
      if(value.canonicalActivityId&&value.canonicalActivityId!==id)redirect(`/dashboard/activity/${encodeURIComponent(value.canonicalActivityId)}`);
      return <><TransactionRealtimeRefresh scope={scope}/><ActivityDetailPage trade={{...value,direction:"BANK_DEBIT",activityKind:"BANK_DEBIT",destinationAmountBasis:"UNKNOWN",fundingBankName:value.bankName,fundingAccountMask:value.accountMask}} timeline={[]} available/></>;
    }
    if(!funding.ok&&![400,404].includes(funding.status))return <ActivityDetailPage trade={null} timeline={[]} available={false}/>;
  }
  const listFailed=!directResponse.ok&&![400,404].includes(directResponse.status)&&tradeResponse.status!==404&&tradeResponse.status!==400;
  const notFound=!conversion&&[400,404].includes(tradeResponse.status)&&[400,404].includes(directResponse.status)&&[400,404].includes(conversionResponse.status);

  return <><TransactionRealtimeRefresh scope={scope}/><ActivityDetailPage
    trade={conversion}
    supportKind="CONVERSION"
    timeline={conversion?mapDirectTimeline(Array.isArray(conversionTimeline.value)?conversionTimeline.value:[]):[]}
    available={(!listFailed||conversionResponse.ok)&&(Boolean(conversion)||notFound)}
  /></>;
}
