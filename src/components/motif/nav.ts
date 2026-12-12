import { Compass, Home, Map, Bookmark, Plane, User } from "lucide-react";

export const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/saves", label: "My Saves", icon: Bookmark },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/map", label: "My Map", icon: Map },
  { href: "/trips", label: "My Trips", icon: Plane },
  { href: "/profile", label: "Profile", icon: User },
] as const;

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
