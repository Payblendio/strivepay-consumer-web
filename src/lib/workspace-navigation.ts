"use client";

/** A new workspace must not reuse cached balances, drafts, or support connections. */
export function reloadWorkspace(destination:string){window.location.assign(new URL(destination,window.location.origin).href);}
