import {decimalAmount,formatTradeAmount,type TradeItem} from "@/components/dashboard-route-copy";

export type FeeLine={key:string;label:string;amount:number|string|null;asset:string};
type FeeTrade=Pick<TradeItem,"providerFeeAmount"|"totalFeeAmount"|"reportedFeeAmount"|"merchantFeeAmount"|"merchantFeeCurrency"|"feeCurrency"|"sourceAsset"|"destinationAsset"|"fees"|"feeModel"|"feesComplete">;

export function formatFeeAmount(line:FeeLine){
  if(line.amount==null)return "Not reported";
  return line.asset?formatTradeAmount(line.amount,line.asset):`${formatTradeAmount(line.amount)} (unit not reported)`;
}
function feeAmount(value:number|string|null|undefined){const decimal=decimalAmount(value);return decimal!==null&&!decimal.startsWith("-")?value??null:null;}
function parts(value:number|string){const decimal=decimalAmount(value)!;const [integer,fraction=""]=decimal.replace(/^\+/,"").split(".");return {coefficient:BigInt(integer+fraction),scale:fraction.length};}
function combine(values:Array<number|string>,subtract=false){
  const parsed=values.map(parts),scale=Math.max(...parsed.map(value=>value.scale));
  const coefficients=parsed.map(value=>value.coefficient*BigInt(10)**BigInt(scale-value.scale));
  const sum=coefficients.reduce((total,value,index)=>subtract&&index>0?total-value:total+value,BigInt(0));
  const digits=sum.toString().padStart(scale+1,"0");
  return scale?`${digits.slice(0,-scale)}.${digits.slice(-scale)}`.replace(/\.?0+$/,"")||"0":digits;
}
function atMost(left:number|string,right:number|string){const values=[parts(left),parts(right)],scale=Math.max(...values.map(value=>value.scale));return values[0].coefficient*BigInt(10)**BigInt(scale-values[0].scale)<=values[1].coefficient*BigInt(10)**BigInt(scale-values[1].scale);}
function feeLabel(type:string){
  if(["PLATFORM","MERCHANT","STRIVEPAY"].includes(type))return "StrivePay fee";
  if(["PROCESSING","PROVIDER","BAKKT"].includes(type))return "Processing fee";
  if(["NETWORK","WITHDRAWAL","BLOCKCHAIN"].includes(type))return "Network fee";
  if(["BANK","PAYOUT"].includes(type))return "Bank transfer fee";
  if(["EXCHANGE","SWAP"].includes(type))return "Exchange fee";
  return type?`${type.replaceAll("_"," ").toLowerCase().replace(/\b\w/g,letter=>letter.toUpperCase())} fee`:"Fee";
}

/** Only explicit fee units and fee-model metadata can establish a total. */
export function tradeFeeSummary(trade:FeeTrade,_buy:boolean):{lines:FeeLine[];total:FeeLine|null}{
  void _buy;
  const rows:FeeLine[]=[];
  const provider=feeAmount(trade.providerFeeAmount),merchant=feeAmount(trade.merchantFeeAmount);
  const reportedTotal=feeAmount(trade.totalFeeAmount);
  const providerAsset=trade.feeCurrency?.trim()??"",merchantAsset=trade.merchantFeeCurrency?.trim()??"";
  const inclusive=trade.feeModel==="INCLUSIVE"&&reportedTotal!=null&&Boolean(providerAsset);
  const nested=inclusive&&merchant!=null&&merchantAsset===providerAsset&&atMost(merchant,reportedTotal!);
  if(nested){
    rows.push({key:"merchant",label:"StrivePay fee",amount:merchant,asset:providerAsset});
    rows.push({key:"provider",label:"Processing fee",amount:provider??combine([reportedTotal!,merchant!],true),asset:providerAsset});
  }else{
    if(trade.providerFeeAmount!=null)rows.push({key:"provider",label:"Processing fee",amount:provider,asset:providerAsset});
    if(trade.merchantFeeAmount!=null)rows.push({key:"merchant",label:inclusive?"StrivePay share of reported fees":"StrivePay fee",amount:merchant,asset:merchantAsset});
    if(inclusive&&!rows.length)rows.push({key:"reported-total",label:"Total fees",amount:reportedTotal,asset:providerAsset});
  }
  if(trade.reportedFeeAmount!=null)rows.push({key:"reported",label:"Reported fee (total not confirmed)",amount:feeAmount(trade.reportedFeeAmount),asset:providerAsset});
  for(const [index,fee] of (trade.fees??[]).entries()){
    const status=fee.status?.toUpperCase();
    if(status&&["VOID","VOIDED","CANCELLED","REVERSED","REFUNDED"].includes(status))continue;
    const label=feeLabel((fee.feeType??"").toUpperCase());
    const quoted=status&&["QUOTED","ESTIMATED","PENDING","ACCRUED"].includes(status);
    rows.push({key:`fee-${index}`,label:quoted?`${label} (${status!.toLowerCase()})`:label,amount:feeAmount(fee.amount),asset:(fee.asset??fee.assetCode??"").trim()});
  }
  // Other fee components may use another asset or be outside the reported total.
  if(inclusive&&trade.reportedFeeAmount==null&&!(trade.fees?.length)&&trade.feesComplete===true)return {lines:rows,total:{key:"total",label:"Total fees",amount:reportedTotal,asset:providerAsset}};
  if(trade.feeModel==="ADDITIVE"&&trade.reportedFeeAmount==null&&trade.feesComplete===true)return {lines:rows,total:totalFeeLine(rows)};
  return {lines:rows,total:null};
}
export function tradeFeeLines(trade:FeeTrade,buy:boolean){return tradeFeeSummary(trade,buy).lines;}
export function totalFeeLine(lines:FeeLine[],trade?:FeeTrade,buy=true):FeeLine|null{
  if(trade)return tradeFeeSummary(trade,buy).total;
  if(lines.length<2||!lines[0].asset||!lines.every(line=>line.asset===lines[0].asset&&line.amount!=null&&!/\((quoted|estimated|pending|accrued)\)/i.test(line.label)))return null;
  return {key:"total",label:"Total fees",amount:combine(lines.map(line=>line.amount!)),asset:lines[0].asset};
}
