import Link from "next/link";
import { NAV, SITE } from "../content/site";

export function SiteHeader() {
  return <header className="site-header"><div className="site-header__inner">
    <Link className="wordmark" href="/" aria-label={SITE.name + " home"}><span className="wordmark__mark" aria-hidden="true">EP</span><span>{SITE.name}</span></Link>
    <nav className="site-nav" aria-label="Primary navigation">{NAV.map((item) => <Link key={item.href} href={item.href}>{item.label}</Link>)}</nav>
    <Link className="button button--small" href="/app/fixtures/">Open demo</Link>
  </div></header>;
}
