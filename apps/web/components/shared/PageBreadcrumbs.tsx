import Link from "next/link";
import {
  Breadcrumbs,
  type BreadcrumbItem,
  type BreadcrumbLinkProps,
} from "@lerhem/ui";

function NextBreadcrumbLink({
  href,
  className,
  children,
  ...rest
}: BreadcrumbLinkProps) {
  return (
    <Link href={href} className={className} {...rest}>
      {children}
    </Link>
  );
}

export default function PageBreadcrumbs({
  items,
  className,
}: {
  items: BreadcrumbItem[];
  className?: string;
}) {
  return (
    <Breadcrumbs
      items={items}
      className={className}
      LinkComponent={NextBreadcrumbLink}
    />
  );
}
