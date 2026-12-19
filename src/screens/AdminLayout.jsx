// Platform Admin shell — light sidebar + top bar. Used by every screen in this app.

import { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  ArrowLeftRight,
  Banknote,
  Bell,
  Briefcase,
  CalendarCheck,
  CirclePlay,
  ChevronDown,
  CreditCard,
  Headset,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
  ReceiptText,
  BadgePercent,
  Gift,
  LayoutGrid,
  Settings2,
  FileText,
  ChartColumn,
  MessageSquareText,
  Tags,
  Ticket,
  Store,
  Building2,
  Receipt,
  UserCog,
  TrendingUp,
  Truck,
  Users,
  FileCheck,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";
import { BRAND_NAME, BRAND_SUFFIX, PORTAL_NAME } from "@/lib/brand";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { useConfirm } from "@/components/admin/useConfirm";
import { useOpenTicketCount } from "@/hooks/admin/useTickets";
import { useDocumentReviewSummary } from "@/hooks/admin/useDeliveryPartners";
import { canOpen } from "@/lib/adminAccess";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/stores", label: "Store Management", icon: Store },
  { to: "/finance", label: "Financial Analytics", icon: TrendingUp },
  // Every order with its money split, and the week's payouts to restaurants and riders.
  { to: "/money", label: "Orders & Money", icon: Banknote },
  // Every payment in and out, from every source, as one ledger.
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/weekly-report", label: "Weekly Report", icon: CalendarCheck },
  // The receipts behind the revenue figures on the finance screens.
  { to: "/bills", label: "Restaurant Bills", icon: ReceiptText },
  // Yulo's own tax invoices for what it sells (plans, form fees, QR stands…) and the tax report.
  { to: "/invoices", label: "Invoices", icon: Receipt },
  { to: "/customers", label: "Customer Report", icon: Users },
  // Weekly restaurant payouts (manual release) and the payment issues raised about them.
  { to: "/payouts", label: "Restaurant Payouts", icon: CreditCard },
  { to: "/delivery-partners", label: "Delivery Partners", icon: Truck },
  // Rider documents uploaded and not checked yet; the badge counts them.
  { to: "/delivery-partners/documents", label: "Documents to check", icon: FileCheck, countKey: "riderDocuments" },
  // YouTube videos riders watch in the app.
  { to: "/delivery-partners/training", label: "Training videos", icon: CirclePlay },
  { to: "/tickets", label: "Support & Tickets", icon: Headset },
  // Applications from the careers portal (yulo_careers).
  { to: "/job-applications", label: "Job Applications", icon: Briefcase },
  // Coupon partners (salons, spas, shops) whose coupons customers get after ordering.
  { group: "Coupons" },
  { to: "/coupons", label: "Coupons", icon: Ticket, exact: true },
  { to: "/sellers", label: "Sellers", icon: Store },
  // "Choose your business" on the careers portal: shops applying to become sellers.
  { to: "/partner-applications", label: "Seller Applications", icon: Building2 },
  { to: "/coupon-offers", label: "Offer review", icon: BadgePercent },
  { to: "/coupon-plans", label: "Coupon plans", icon: Tags },
  { to: "/coupons/complimentary", label: "Complimentary", icon: Gift },
  { to: "/coupon-categories", label: "Categories", icon: LayoutGrid },
  { to: "/coupon-reports", label: "Coupon reports", icon: ChartColumn },
  { to: "/seller-bills", label: "Seller bills", icon: FileText },
  {
    to: "/reminder-campaigns",
    label: "Reminder campaigns",
    icon: MessageSquareText,
  },
  { to: "/coupon-settings", label: "Coupon settings", icon: Settings2 },
  // Super admin only: team accounts (phone + PIN) and the roles that decide their pages.
  { group: "Admin", superOnly: true },
  { to: "/team", label: "Team & roles", icon: UserCog },
];

/** The sidebar paths, in order — where a team account lands after signing in. */
export const NAV_PATHS = NAV.filter((i) => i.to).map((i) => i.to);

// Only the pages this account may open; a group heading only when something under it remains.
function visibleNav(user) {
  const out = [];
  let pendingGroup = null;
  for (const item of NAV) {
    if (item.group) {
      pendingGroup = item;
      continue;
    }
    if (!canOpen(user, item.to)) continue;
    if (pendingGroup) {
      out.push(pendingGroup);
      pendingGroup = null;
    }
    out.push(item);
  }
  return out;
}

function UserMenu({ compact = false }) {
  const navigate = useNavigate();
  const { user, logout } = useAdminAuth();
  const name = user?.name ?? PORTAL_NAME;
  // A team account shows its phone and role instead of an email.
  const email = user?.email ?? (user?.phone ? `${user.phone}${user.roleName ? ` · ${user.roleName}` : ""}` : "");

  const confirm = useConfirm();
  // Set when Logout is picked, so the menu doesn't pull focus back to its trigger and away
  // from the confirm's Cancel button as it closes.
  const askingRef = useRef(false);

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className={cn(
              "flex w-full items-center gap-2.5 rounded-xl border border-brand-cream/70 bg-white px-2.5 py-2 text-left transition hover:bg-brand-cream/20",
              compact &&
                "border-0 bg-transparent px-1.5 py-1 hover:bg-brand-cream/30",
            )}
          >
            <Avatar className="h-9 w-9">
              <AvatarFallback className="bg-brand-orange text-xs font-semibold text-white">
                {initials(name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {user?.role === "admin_member" ? (user.roleName ?? "Team") : PORTAL_NAME}
              </p>
            </div>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-56"
          onCloseAutoFocus={(e) => {
            if (askingRef.current) {
              e.preventDefault();
              askingRef.current = false;
            }
          }}
        >
          <div className="px-2 py-1.5">
            <p className="text-sm font-semibold">{name}</p>
            <p className="truncate text-xs text-muted-foreground">{email}</p>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            // Asked from the menu item: the dropdown closes, the confirm opens in its place.
            onSelect={() => {
              askingRef.current = true;
              confirm.ask({
                title: "Log out of the admin portal?",
                description: `You'll be signed out${email ? ` as ${email}` : ""} and need to sign in again. Unsaved edits on this page are lost.`,
                confirmLabel: "Log out",
                onConfirm: handleLogout,
              });
            }}
            className="gap-2 text-brand-maroon"
          >
            <LogOut className="h-4 w-4" /> Logout
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {confirm.dialog}
    </>
  );
}

// Open support tickets: in the page header on wide screens, in the top bar on phones.
function TicketBell({ count, onOpen, className }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "relative h-9 w-9 shrink-0 place-items-center rounded-lg border border-brand-cream/60 bg-white text-status-muted",
        className,
      )}
      aria-label="Open support tickets"
    >
      <Bell className="h-[18px] w-[18px]" />
      {count > 0 ? (
        <span className="absolute -right-1.5 -top-1.5 grid h-4.5 min-w-[18px] place-items-center rounded-full bg-brand-orange px-1 text-[10px] font-bold text-white">
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </button>
  );
}

// Re-exported for the screens that import formatters alongside the layout.
export { formatPrice, formatNumber, formatDate } from "@/lib/format";

export default function AdminLayout({
  children,
  title,
  breadcrumb,
  subtitle,
  action,
  // Extra classes on <main> — the payout pages pass "pay-scope" for their own design system.
  mainClassName,
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user } = useAdminAuth();
  const canTickets = canOpen(user, "/tickets");
  const openTickets = useOpenTicketCount({ enabled: canTickets });
  const nav = visibleNav(user);
  // The most specific item wins: /delivery-partners/documents lights up only "Documents to
  // check", not "Delivery Partners" too.
  const matches = (item) =>
    item.to && (item.exact ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`));
  const best = nav.filter(matches).sort((a, b) => b.to.length - a.to.length)[0];
  const isActive = (item) => item === best;
  const docSummary = useDocumentReviewSummary({ enabled: canOpen(user, "/delivery-partners") });
  const counts = { riderDocuments: docSummary.data?.toCheck ?? 0 };
  // Phones and tablets (below lg): the sidebar is a drawer behind the menu button. It closes on
  // every page change, on Escape and on a tap outside it.
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => setNavOpen(false), [pathname]);
  useEffect(() => {
    if (!navOpen) return undefined;
    const onKey = (e) => e.key === "Escape" && setNavOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);
  // Keep the current page's menu item in view: on a short window (or zoomed in) the nav scrolls,
  // and a page low in the list would otherwise open with its item hidden below the fold.
  const navRef = useRef(null);
  useEffect(() => {
    navRef.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView?.({ block: "nearest" });
  });

  return (
    <div className="flex min-h-screen bg-brand-surface font-sans text-brand-ink">
      {/* Full-height column: logo and account menu stay put, and the nav between them scrolls on
          its own — at 150 % zoom (or on a short laptop screen) the list is taller than the window
          and its last items were cut off with no way to reach them. */}
      {navOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          aria-hidden="true"
          onClick={() => setNavOpen(false)}
        />
      ) : null}
      <aside
        id="admin-sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-screen w-[260px] max-w-[85vw] shrink-0 flex-col border-r border-brand-cream/60 bg-white transition-transform duration-200",
          "lg:sticky lg:top-0 lg:z-auto lg:max-w-none lg:translate-x-0 lg:transition-none",
          navOpen ? "translate-x-0 shadow-xl" : "-translate-x-full",
        )}
        aria-label="Sidebar"
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center gap-3 px-6 pb-6 pt-6">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-orange text-white">
              <Store className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <p className="text-lg font-bold">
                {BRAND_NAME}
                <span className="text-brand-orange">{BRAND_SUFFIX}</span>
              </p>
              <p className="text-[11px] text-muted-foreground">{PORTAL_NAME}</p>
            </div>
            <button
              type="button"
              onClick={() => setNavOpen(false)}
              className="ml-auto grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-brand-cream/40 lg:hidden"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav
            ref={navRef}
            aria-label="Main"
            className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain px-3 pb-3"
          >
            {nav.map((item) => {
              if (item.group) {
                return (
                  <p
                    key={`group-${item.group}`}
                    className="px-4 pb-1 pt-4 text-[11px] font-bold uppercase tracking-wide text-muted-foreground"
                  >
                    {item.group}
                  </p>
                );
              }
              const Icon = item.icon;
              const active = isActive(item);
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => navigate(item.to)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-4 py-2.5 text-left text-sm font-medium transition-colors",
                    active
                      ? "bg-brand-orange text-white shadow-sm"
                      : "text-brand-ink2 hover:bg-brand-cream/40",
                  )}
                >
                  <Icon
                    className="h-[18px] w-[18px] shrink-0"
                    strokeWidth={1.9}
                  />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.countKey && counts[item.countKey] > 0 ? (
                    <span
                      className={cn(
                        "grid h-5 min-w-[20px] place-items-center rounded-full px-1.5 text-[11px] font-bold",
                        active ? "bg-white text-brand-orange" : "bg-brand-orange text-white",
                      )}
                      aria-label={`${counts[item.countKey]} to check`}
                    >
                      {counts[item.countKey] > 99 ? "99+" : counts[item.countKey]}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="shrink-0 border-t border-brand-cream/60 p-3">
          <UserMenu />
        </div>
      </aside>

      <main
        className={cn(
          "flex min-w-0 flex-1 flex-col gap-5 p-4 pb-12 sm:p-6 lg:px-7",
          mainClassName,
        )}
      >
        {/* Phones and tablets: the menu button and the brand, above the page header. */}
        <div className="-mx-4 -mt-4 flex items-center gap-3 border-b border-brand-cream/60 bg-white px-4 py-3 sm:-mx-6 sm:-mt-6 sm:px-6 lg:hidden">
          <button
            type="button"
            onClick={() => setNavOpen(true)}
            className="grid h-10 w-10 place-items-center rounded-lg border border-brand-cream/70 text-brand-ink"
            aria-label="Open menu"
            aria-expanded={navOpen}
            aria-controls="admin-sidebar"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-orange text-white">
            <Store className="h-4 w-4" />
          </span>
          <p className="text-base font-bold">
            {BRAND_NAME}
            <span className="text-brand-orange">{BRAND_SUFFIX}</span>
          </p>
          {canTickets ? (
            <TicketBell count={openTickets} onOpen={() => navigate("/tickets")} className="ml-auto grid" />
          ) : null}
        </div>
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {breadcrumb ? (
              <p className="text-xs text-muted-foreground">{breadcrumb}</p>
            ) : null}
            {title ? <h1 className="break-words text-xl font-bold sm:text-2xl">{title}</h1> : null}
            {subtitle ? (
              <p className="text-sm text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
          <div className="flex max-w-full flex-wrap items-center gap-2 sm:gap-3.5">
            {action}
            {canTickets ? (
              <TicketBell count={openTickets} onOpen={() => navigate("/tickets")} className="hidden lg:grid" />
            ) : null}
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}
