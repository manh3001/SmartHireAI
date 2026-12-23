"use client";

import { useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type Role = "CANDIDATE" | "RECRUITER" | "ADMIN" | undefined;
type NavLink = { href: string; label: string; roles?: Role[] };

const LINKS: NavLink[] = [
  { href: "/dashboard", label: "Bảng điều khiển" },
  { href: "/jobs", label: "Việc làm" },
  { href: "/companies", label: "Công ty" },
  { href: "/candidates", label: "Ứng viên", roles: ["RECRUITER"] },
  { href: "/interviews", label: "Lịch phỏng vấn", roles: ["CANDIDATE", "RECRUITER"] },
  { href: "/settings/profile", label: "Hồ sơ", roles: ["CANDIDATE"] },
  { href: "/admin", label: "Quản trị", roles: ["ADMIN"] },
];

const linksFor = (role: Role) => LINKS.filter((l) => !l.roles || l.roles.includes(role));

function useIsActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(href + "/");
}

export function NavLinks({ role }: { role: Role }) {
  const isActive = useIsActive();
  return linksFor(role).map(({ href, label }) => (
    <Link
      key={href}
      href={href}
      aria-current={isActive(href) ? "page" : undefined}
      className={cn(
        "whitespace-nowrap text-sm font-medium transition-colors",
        isActive(href)
          ? "border-b-2 border-primary pb-0.5 text-primary"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  ));
}

/** Holds everything the full navigation bar shows, for screens too narrow to fit it. */
export function NavMenu({ role, signOutAction }: { role: Role; signOutAction: () => Promise<void> }) {
  const isActive = useIsActive();
  const [isPending, startTransition] = useTransition();
  const menuLinks: NavLink[] = [
    ...linksFor(role),
    { href: "/blog", label: "Cẩm nang" },
    { href: "/settings/security", label: "Bảo mật" },
  ];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "h-9 w-9")}
        aria-label="Mở menu"
      >
        <Menu className="h-5 w-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {menuLinks.map(({ href, label }) => (
          <DropdownMenuItem
            key={href}
            render={<Link href={href} aria-current={isActive(href) ? "page" : undefined} />}
            className={cn("py-2", isActive(href) && "font-medium text-primary")}
          >
            {label}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="py-2"
          disabled={isPending}
          onClick={() => startTransition(() => signOutAction())}
        >
          <LogOut className="mr-2 h-4 w-4" /> Đăng xuất
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
