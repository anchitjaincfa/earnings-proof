import type { ReactNode } from "react";
export function PageHeader({kicker,title,lede,aside}:{kicker:string;title:string;lede:string;aside?:ReactNode}){return <section className="page-header"><div><p className="kicker">{kicker}</p><h1>{title}</h1><p className="lede">{lede}</p></div>{aside?<aside className="page-header__aside">{aside}</aside>:null}</section>}
