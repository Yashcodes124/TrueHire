import React from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronRight, LogOut, Menu, Search } from "lucide-react";
import { useAuth } from "../../features/auth/useAuth";
import { Badge, Button, ThemeToggle } from "../ui";
import { getRouteContext, isNavItemActive, NAV_ITEMS } from "./navigation";

export interface TopNavProps {
  onOpenMobileNav: () => void;
  onOpenCommandPalette?: () => void;
  showHorizontalLinks?: boolean;
}

export const TopNav: React.FC<TopNavProps> = ({
  onOpenMobileNav,
  onOpenCommandPalette,
  showHorizontalLinks = false,
}) => {
  const location = useLocation();
  const { user, logout } = useAuth();
  const routeContext = getRouteContext(location.pathname);
  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || user?.role === "ADMIN",
  );

  return (
    <header className="sticky top-0 z-20 h-16 border-b border-border bg-surface">
      <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Mobile Menu Button + Brand (on <lg) + Route Context Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-input border border-border bg-surface text-content-body hover:bg-muted hover:text-content-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <Link
            to="/dashboard"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight text-content-heading lg:hidden"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-sm bg-primary text-[11px] font-bold text-white">
              TH
            </span>
            <span className="hidden sm:inline">TrueHire</span>
          </Link>

          {/* Breadcrumb Context */}
          <nav
            aria-label="Current Page Context"
            className="flex items-center gap-1.5 text-xs sm:text-sm min-w-0"
          >
            <span className="hidden text-content-secondary sm:inline">
              {routeContext.parentPath ? (
                <Link
                  to={routeContext.parentPath}
                  className="hover:text-content-heading hover:underline"
                >
                  {routeContext.section}
                </Link>
              ) : (
                routeContext.section
              )}
            </span>
            <ChevronRight
              className="hidden h-3.5 w-3.5 shrink-0 text-content-secondary sm:inline"
              aria-hidden="true"
            />
            <span className="truncate font-semibold text-content-heading">
              {routeContext.title}
            </span>
          </nav>
        </div>

        {/* Optional Horizontal Nav (Used when TopNav renders standalone without Sidebar) */}
        {showHorizontalLinks && (
          <nav
            aria-label="Horizontal Workspace Navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {visibleNavItems.map((item) => {
              const active = isNavItemActive(location.pathname, item);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-input px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-primary-soft text-primary font-semibold"
                      : "text-content-body hover:bg-muted hover:text-content-heading"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}

        {/* Right: Quick Jump + Theme Toggle + Responsive Account Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {onOpenCommandPalette && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              aria-label="Open quick navigation (Command+K)"
              className="hidden items-center gap-2 rounded-input border border-border bg-muted/60 px-2.5 py-1.5 text-xs text-content-secondary transition-colors hover:border-border-strong hover:bg-muted hover:text-content-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:inline-flex"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Quick jump</span>
              <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-medium text-content-secondary">
                ⌘K
              </kbd>
            </button>
          )}
          <ThemeToggle variant="compact" />
          {user && (showHorizontalLinks ? (
            <div className="hidden items-center gap-2 sm:flex">
              {user.targetRole && (
                <Badge
                  tone="neutral"
                  size="sm"
                  className="hidden md:inline-flex max-w-[200px] truncate"
                >
                  Target: {user.targetRole}
                </Badge>
              )}
              <Link
                to="/profile"
                className="rounded-input px-2.5 py-1.5 text-xs font-medium text-content-body hover:bg-muted hover:text-content-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {user.name || user.email}
              </Link>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void logout()}
                leftIcon={<LogOut className="h-3.5 w-3.5" />}
              >
                Sign out
              </Button>
            </div>
          ) : (
            <Link
              to="/profile"
              className="hidden sm:inline-flex lg:hidden items-center rounded-input border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-content-body hover:bg-muted hover:text-content-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {user.name || user.email}
            </Link>
          ))}
        </div>
      </div>
    </header>
  );
};
