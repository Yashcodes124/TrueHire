import React, { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAuth } from "../../features/auth/useAuth";
import { Button, Drawer, ThemeToggle } from "../ui";
import { isNavItemActive, NAV_ITEMS, type NavItem } from "./navigation";

export interface MobileNavProps {
  open: boolean;
  onClose: () => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({ open, onClose }) => {
  const location = useLocation();
  const { user, logout } = useAuth();

  const navItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || user?.role === "ADMIN",
  );
  const workspaceItems = navItems.filter((i) => i.group === "workspace");
  const pipelineItems = navItems.filter((i) => i.group === "pipeline");
  const accountItems = navItems.filter((i) => i.group === "account");

  // Close mobile drawer automatically when route changes
  useEffect(() => {
    if (open) {
      onClose();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  const renderGroup = (title: string, items: NavItem[]) => (
    <div className="space-y-1">
      <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-content-secondary">
        {title}
      </p>
      <div className="space-y-0.5">
        {items.map((item) => {
          const active = isNavItemActive(location.pathname, item);
          const Icon = item.icon;
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={onClose}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-input px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                active
                  ? "bg-primary-soft text-primary font-semibold"
                  : "text-content-body hover:bg-muted hover:text-content-heading"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-primary" : "text-content-secondary"
                }`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      side="left"
      widthClassName="max-w-xs"
      title="TrueHire"
      description={
        user?.targetRole
          ? `Target Role: ${user.targetRole}`
          : "Career Readiness Workspace"
      }
      footer={
        <div className="w-full space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-content-secondary">
              Theme
            </span>
            <ThemeToggle variant="segmented" />
          </div>
          {user && (
            <div className="space-y-2 border-t border-border pt-3">
              <div className="min-w-0 text-xs">
                <p className="font-semibold text-content-heading truncate">
                  {user.name || user.email}
                </p>
                {user.name && (
                  <p className="text-[11px] text-content-secondary truncate">
                    {user.email}
                  </p>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                fullWidth
                onClick={() => {
                  onClose();
                  void logout();
                }}
                leftIcon={<LogOut className="h-3.5 w-3.5" />}
              >
                Sign out
              </Button>
            </div>
          )}
        </div>
      }
    >
      <nav aria-label="Mobile Navigation" className="space-y-5">
        {renderGroup("Readiness & Prep", workspaceItems)}
        {renderGroup("Job Pipeline", pipelineItems)}
        {renderGroup("Settings", accountItems)}
      </nav>
    </Drawer>
  );
};
