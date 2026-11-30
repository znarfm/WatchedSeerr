"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div
      data-slot="table-container"
      className="relative w-full overflow-x-auto"
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-xs", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

const tableRowVariants = cva(
  "border-b transition-colors has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted",
  {
    variants: {
      variant: {
        default: "hover:bg-muted/50",
        subrow: "bg-muted/10 hover:bg-muted/20",
        header: "hover:bg-transparent",
        muted: "bg-muted/40 hover:bg-muted/40",
      },
      interactive: {
        true: "group cursor-pointer",
        false: "",
      },
    },
    defaultVariants: {
      variant: "default",
      interactive: false,
    },
  }
)

function TableRow({
  className,
  variant = "default",
  interactive = false,
  ...props
}: React.ComponentProps<"tr"> & VariantProps<typeof tableRowVariants>) {
  return (
    <tr
      data-slot="table-row"
      className={cn(tableRowVariants({ variant, interactive }), className)}
      {...props}
    />
  )
}

const tableHeadVariants = cva(
  "h-10 align-middle font-medium whitespace-nowrap text-foreground [&:has([role=checkbox])]:pr-0",
  {
    variants: {
      sticky: {
        none: "",
        left: "sticky -left-px z-20 border-r border-border bg-background",
        "left-0": "sticky left-0 z-10 border-r border-border bg-background",
        "left-card": "sticky left-0 z-20 border-r border-border bg-card",
      },
      bordered: {
        true: "border-r border-border",
        "left-muted": "border-l border-border/50",
        false: "",
      },
      align: {
        left: "text-left",
        center: "text-center",
        right: "text-right",
      },
      padding: {
        default: "px-2",
        none: "p-0",
        compact: "p-2 sm:p-3",
        lg: "p-3",
      },
      interactive: {
        true: "cursor-pointer text-muted-foreground uppercase select-none hover:bg-muted/60",
        false: "",
      },
    },
    defaultVariants: {
      sticky: "none",
      bordered: false,
      align: "left",
      padding: "default",
      interactive: false,
    },
  }
)

function TableHead({
  className,
  sticky = "none",
  bordered = false,
  align = "left",
  padding = "default",
  interactive = false,
  ...props
}: React.ComponentProps<"th"> & VariantProps<typeof tableHeadVariants>) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        tableHeadVariants({ sticky, bordered, align, padding, interactive }),
        className
      )}
      {...props}
    />
  )
}

const tableCellVariants = cva(
  "align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0",
  {
    variants: {
      sticky: {
        none: "",
        left: "sticky -left-px z-10 border-r border-border bg-background",
        "left-0": "sticky left-0 z-10 border-r border-border bg-background",
        "left-card": "sticky left-0 z-10 border-r border-border bg-card",
      },
      bordered: {
        true: "border-r border-border",
        "left-muted": "border-l border-border/50",
        false: "",
      },
      align: {
        left: "text-left",
        center: "text-center",
        right: "text-right",
      },
      padding: {
        default: "p-2",
        none: "p-0",
        compact: "p-2 sm:p-3",
        md: "p-2.5",
        empty: "py-8 text-center text-muted-foreground",
      },
      highlight: {
        true: "bg-primary/5",
        false: "",
      },
    },
    defaultVariants: {
      sticky: "none",
      bordered: false,
      align: "left",
      padding: "default",
      highlight: false,
    },
  }
)

function TableCell({
  className,
  sticky = "none",
  bordered = false,
  align = "left",
  padding = "default",
  highlight = false,
  ...props
}: React.ComponentProps<"td"> & VariantProps<typeof tableCellVariants>) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        tableCellVariants({ sticky, bordered, align, padding, highlight }),
        className
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-xs text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
  tableRowVariants,
  tableHeadVariants,
  tableCellVariants,
}
