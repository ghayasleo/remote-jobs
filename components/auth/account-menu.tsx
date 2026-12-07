"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboardIcon, LogOutIcon, UserRoundIcon } from "lucide-react";
import { toast } from "sonner";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { openSignIn, useProfile } from "@/lib/auth/client";
import { signOutAndForget } from "@/lib/sync";
import { useHydrated } from "@/lib/use-hydrated";
import { useMediaQuery } from "@/lib/use-media-query";
import { cn } from "@/lib/utils";
import { Avatar } from "./avatar";

const SIGN_IN_ENABLED = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

const LINKS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/dashboard/account", label: "Account", icon: UserRoundIcon },
] as const;

async function signOutNow() {
  if (await signOutAndForget()) toast("Signed out");
}

const sheetRow =
  "flex h-12 w-full items-center gap-3.5 rounded-2xl px-3 text-base font-medium transition-colors duration-150 outline-none hover:bg-muted focus-visible:bg-muted active:bg-muted aria-[current=page]:bg-muted [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";

/**
 * "Sign in" when signed out; the person's photo when signed in. On a phone the
 * photo opens a sheet from the bottom (drag it down or tap outside to close);
 * from tablet width up, where the header has room, a small menu under it.
 */
export function AccountMenu({ className }: { className?: string }) {
  const profile = useProfile();
  const hydrated = useHydrated();
  const pathname = usePathname();
  // The same width at which the header shows its Dashboard link (md).
  const wide = useMediaQuery("(min-width: 48rem)");
  if (!SIGN_IN_ENABLED) return null;
  // The prerendered page can't know who's signed in: hold the space instead of flashing "Sign in".
  if (!hydrated) return <span aria-hidden className={cn("block h-10 w-10 sm:w-24", className)} />;

  if (!profile) {
    return (
      <button
        type="button"
        onClick={() => openSignIn()}
        className={cn(
          "flex h-10 w-10 items-center justify-center gap-2 rounded-full text-sm font-medium text-muted-foreground transition-colors duration-150 outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-auto sm:px-4",
          className,
        )}
      >
        <UserRoundIcon className="size-5 sm:size-4" aria-hidden />
        <span className="sr-only sm:not-sr-only">Sign in</span>
      </button>
    );
  }

  const trigger = cn(
    "grid size-10 place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
    className,
  );
  const label = `Account: ${profile.name ?? "signed in"}`;
  const name = profile.name ?? "Signed in";

  if (!wide) {
    return (
      <Drawer>
        <DrawerTrigger className={trigger} aria-label={label}>
          <Avatar profile={profile} />
        </DrawerTrigger>
        <DrawerContent>
          <DrawerHeader className="flex-row items-center gap-3 px-5 pt-5 pb-3">
            <Avatar profile={profile} className="size-11 text-sm" />
            <div className="min-w-0 text-left">
              <DrawerTitle data-clarity-mask="True" className="truncate text-lg font-semibold">{name}</DrawerTitle>
              <DrawerDescription>Signed in with Google</DrawerDescription>
            </div>
          </DrawerHeader>
          <ul className="px-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            {LINKS.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <DrawerClose asChild>
                  <Link href={href} aria-current={pathname === href ? "page" : undefined} className={sheetRow}>
                    <Icon aria-hidden />
                    {label}
                  </Link>
                </DrawerClose>
              </li>
            ))}
            <li aria-hidden className="mx-3 my-1.5 border-t" />
            <li>
              <DrawerClose asChild>
                <button type="button" onClick={signOutNow} className={sheetRow}>
                  <LogOutIcon aria-hidden />
                  Sign out
                </button>
              </DrawerClose>
            </li>
          </ul>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={trigger} aria-label={label}>
        <Avatar profile={profile} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-2xl p-1.5">
        <DropdownMenuLabel data-clarity-mask="True" className="truncate px-2 py-1.5">{name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {LINKS.map(({ href, label, icon: Icon }) => (
          <DropdownMenuItem key={href} asChild className="rounded-xl px-2 py-2">
            <Link href={href}>
              <Icon aria-hidden />
              {label}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem className="rounded-xl px-2 py-2" onSelect={signOutNow}>
          <LogOutIcon aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
