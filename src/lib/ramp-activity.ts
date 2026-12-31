import {tradesFromRampActivity,type RampActivityItem,type TradeItem} from "@/components/dashboard-route-copy";

export type RampActivityDetail=RampActivityItem&{direction:string;createdAt:string;providerFeeAmount?:number|string|null;totalFeeAmount?:number|string|null;reportedFeeAmount?:number|string|null;merchantFeeAmount?:number|string|null;merchantFeeCurrency?:string|null;exchangeRate?:number|string|null;blockchainHash?:string;transferReference?:string;occurredAt?:string;settlementWalletAddress?:string;sendingAddress?:string;receivingAddress?:string;payoutAccountId?:string;payoutAccountName?:string;payoutAccountMask?:string;recipientType?:string;beneficiaryName?:string;beneficiaryAccountName?:string;beneficiaryCurrency?:string;beneficiaryAccountMask?:string};

export function rampDetailTrade(item:RampActivityDetail):TradeItem{
  const base=tradesFromRampActivity([{...item,fiatCurrency:item.fiatCurrency??item.beneficiaryCurrency}])[0];
  const confirmed=base.destinationAmountBasis==="ACTUAL";
  return {...base,providerFeeAmount:null,totalFeeAmount:null,reportedFeeAmount:item.reportedFeeAmount,merchantFeeAmount:confirmed?item.merchantFeeAmount:null,merchantFeeCurrency:item.merchantFeeCurrency,feeCurrency:item.feeCurrency,
    feeModel:"UNKNOWN",feesComplete:false,exchangeRate:item.exchangeRate,
    blockchainHash:item.blockchainHash,transferReference:item.transferReference,occurredAt:item.settlementConfirmedAt??item.occurredAt,
    settlementWalletAddress:item.settlementWalletAddress,sendingAddress:item.sendingAddress,receivingAddress:item.receivingAddress,
    payoutAccountId:item.payoutAccountId,payoutAccountName:item.payoutAccountName,payoutAccountMask:item.payoutAccountMask,
    recipientType:item.recipientType,beneficiaryName:item.beneficiaryName,beneficiaryAccountName:item.beneficiaryAccountName,
    beneficiaryCurrency:item.beneficiaryCurrency??item.fiatCurrency,beneficiaryAccountMask:item.beneficiaryAccountMask,
  };
}
