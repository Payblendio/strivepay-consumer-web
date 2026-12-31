"use client";

import Link from "next/link";
import {useEffect,useState} from "react";
import {CircleFlag} from "react-circle-flags";
import {IconArrowRight,IconLoader2} from "@tabler/icons-react";
import {customerFetch} from "@/lib/customer-session";
import {apiErrorMessage} from "@/lib/api-error";
import {AssetLogo} from "@/components/ui/crypto-logo";
import {buyLane,sellLane,type ReadyLane,type ReadyPreference,type ReadyFunding,type ReadyPayout} from "./ready-route-copy";

type BankAccount={accountName:string;currency:string;mainRecipient:boolean;accountMask?:string|null;status:string};
type NativeDestination={accountName:string;maskedAccountNumber:string;status:string};

const FIAT_FLAG:Record<string,string>={USD:"us",EUR:"eu",GBP:"gb",NGN:"ng",AED:"ae",TRY:"tr",INR:"in",PKR:"pk",BRL:"br",ARS:"ar",CAD:"ca",COP:"co",IDR:"id",KES:"ke",PHP:"ph",VND:"vn",GHS:"gh",GTQ:"gt",MXN:"mx",JPY:"jp",NPR:"np",OMR:"om",QAR:"qa",SGD:"sg",TZS:"tz",UGX:"ug",XAF:"cm",ZMW:"zm"};

class RouteError extends Error{status:number;constructor(message:string,status:number){super(message);this.status=status;}}
async function api<T>(path:string):Promise<T>{
  const response=await customerFetch(`/api/onboarding/money-routes${path}`,{headers:{Accept:"application/json"}});
  const value=response.status===204?null:await response.json().catch(()=>null);
  if(!response.ok)throw new RouteError(apiErrorMessage(value,"Your routes could not be loaded"),response.status);
  return value as T;
}

function assetLogo(code:string,size=32){return <AssetLogo code={code} size={size}/>;}
function fiatLogo(code:string,size=34){return <span className="route-option-logo fiat"><CircleFlag countryCode={FIAT_FLAG[code]??"un"} height={String(size)}/></span>;}
function LaneLogos({lane,buy}:{lane:ReadyLane;buy:boolean}){
  const fiat=fiatLogo(lane.fiat,36);
  const crypto=<span className="route-option-logo">{assetLogo(lane.token,36)}</span>;
  return <span className="route-logo-pair" aria-hidden="true">{buy?<>{fiat}{crypto}</>:<>{crypto}{fiat}</>}</span>;
}

export function ReadyRoutes(){
  const [loading,setLoading]=useState(true);
  const [buy,setBuy]=useState<ReadyLane|null>(null);
  const [sell,setSell]=useState<ReadyLane|null>(null);
  const [error,setError]=useState("");
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{let active=true;void (async()=>{try{
    const preferences=await api<ReadyPreference[]>("/preferences");
    if(!Array.isArray(preferences)||preferences.some(item=>!item||typeof item.token!=="string"||typeof item.fiatCurrency!=="string"||typeof item.network!=="string"))throw new Error("Your routes returned an invalid response. Try again.");
    const preference=preferences[0]??null;
    if(!preference){if(active){setBuy(null);setSell(null);setLoading(false);}return;}
    const native=preference?.routeType==="NATIVE";
    const [fundingAccounts,bankValue,nativeDestinations,nativeFunding]=await Promise.all([
      native?Promise.resolve([]):api<ReadyFunding[]>("/funding-accounts"),
      native?Promise.resolve([]):api<unknown>("/bank-accounts?size=100"),
      native?api<NativeDestination[]>("/native-destinations"):Promise.resolve([]),
      native?api<ReadyFunding|null>("/native-funding-account"):Promise.resolve(null),
    ]);
    const bankAccounts=Array.isArray(bankValue)?bankValue as BankAccount[]:(bankValue as {items?:BankAccount[]}|null)?.items;
    if(!Array.isArray(fundingAccounts)||!Array.isArray(bankAccounts)||!Array.isArray(nativeDestinations))throw new Error("Your routes returned an invalid response. Try again.");
    const funding=native?nativeFunding:fundingAccounts.find(item=>item.currency===preference.fiatCurrency)??null;
    const selectedPayout=bankAccounts.find(item=>item.mainRecipient)??bankAccounts[0];
    const payout:ReadyPayout|null=native&&nativeDestinations[0]?{currency:"NGN",accountName:nativeDestinations[0].accountName,accountMask:nativeDestinations[0].maskedAccountNumber,status:nativeDestinations[0].status}:selectedPayout?{currency:selectedPayout.currency,accountName:selectedPayout.accountName,accountMask:selectedPayout.accountMask??undefined,status:selectedPayout.status}:null;
    if(active){setBuy(buyLane(preference,funding));setSell(sellLane(preference,payout));setError("");}
    }catch(problem){if(active){setBuy(null);setSell(null);setError(problem instanceof Error?problem.message:"Your routes could not be loaded. Try again.");}}
    finally{if(active)setLoading(false);}
  })();return()=>{active=false;};},[attempt]);
  if(loading)return <div className="compliance-loading"><IconLoader2 className="spin"/>Loading your routes…</div>;
  if(error)return <div className="ready-routes"><p role="alert">{error}</p><button type="button" className="compliance-secondary" onClick={()=>{setLoading(true);setError("");setAttempt(value=>value+1);}}>Try again</button></div>;
  return <div className="ready-routes">
    <p className="compliance-form-copy">{buy||sell?"Your configured money routes are shown below.":"Your money routes are not ready yet. Add a pay-in account, settlement wallet, and payout account to continue."}</p>
    <div className="ready-lanes">
      {buy?<article className="ready-lane"><LaneLogos lane={buy} buy/><div><small>{buy.kicker}</small><h3>{buy.title}</h3><p>{buy.line}</p><span>{buy.from}</span><span>{buy.to}</span></div></article>:null}
      {sell?<article className="ready-lane"><LaneLogos lane={sell} buy={false}/><div><small>{sell.kicker}</small><h3>{sell.title}</h3><p>{sell.line}</p><span>{sell.from}</span><span>{sell.to}</span></div></article>:null}
    </div>
    <div className="compliance-form-actions"><Link className="compliance-primary" href={buy||sell?"/dashboard":"/dashboard/accounts"}>{buy||sell?"Open dashboard":"Set up accounts"} <IconArrowRight size={17}/></Link></div>
  </div>;
}
