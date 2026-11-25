import {
  IconBrandGithubFilled,
  IconBrandInstagramFilled,
  IconBrandLinkedinFilled,
  IconBrandX,
  IconBrandYoutubeFilled,
} from "@tabler/icons-react";
import type { ReactNode } from "react";

export interface SocialLinkItem {
  name: string;
  href: string;
  icon: ReactNode;
}

export const socialLinks: SocialLinkItem[] = [
  {
    name: "GitHub",
    href: "https://github.com/IeRhem",
    icon: <IconBrandGithubFilled size={20} aria-hidden="true" />,
  },
  {
    name: "LinkedIn",
    href: "https://www.linkedin.com/in/lerhem",
    icon: <IconBrandLinkedinFilled size={20} aria-hidden="true" />,
  },
  {
    name: "X",
    href: "https://x.com/leRhem",
    icon: <IconBrandX size={20} stroke={2} aria-hidden="true" />,
  },
  {
    name: "Instagram",
    href: "https://www.instagram.com/lerhem_01/",
    icon: <IconBrandInstagramFilled size={20} aria-hidden="true" />,
  },
  {
    name: "YouTube",
    href: "https://www.youtube.com/@leRhem.1",
    icon: <IconBrandYoutubeFilled size={20} aria-hidden="true" />,
  },
];
