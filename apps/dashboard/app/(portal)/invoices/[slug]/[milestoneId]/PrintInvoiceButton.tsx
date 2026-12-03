"use client";

import { IconPrinter } from "@tabler/icons-react";
import { Button } from "@lerhem/ui";

export default function PrintInvoiceButton() {
  return (
    <Button
      type="button"
      variant="primary"
      size="sm"
      onClick={() => window.print()}
    >
      <IconPrinter size={15} stroke={1.75} aria-hidden="true" />
      <span>Print / Save PDF</span>
    </Button>
  );
}
