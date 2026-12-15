import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const cardVariants = cva(
  "group/card flex flex-col gap-(--card-spacing) overflow-hidden rounded-none bg-card py-(--card-spacing) text-xs/relaxed text-card-foreground ring-1 ring-foreground/10 [--card-spacing:--spacing(4)] has-data-[slot=card-footer]:pb-0 has-[>img:first-child]:pt-0 data-[size=sm]:[--card-spacing:--spacing(3)] data-[size=sm]:has-data-[slot=card-footer]:pb-0 *:[img:first-child]:rounded-none *:[img:last-child]:rounded-none",
  {
    variants: {
      variant: {
        default: "",
        muted: "bg-muted/20",
        "muted-highlighted": "bg-muted/40 ring-primary/40",
        stat: "gap-0 py-0 transition-colors",
      },
      tone: {
        none: "",
        default: "border-border bg-muted/20 hover:bg-muted/30",
        success: "border-border bg-status-success/5 hover:bg-status-success/10",
        warning: "border-border bg-status-warning/5 hover:bg-status-warning/10",
        info: "border-border bg-status-info/5 hover:bg-status-info/10",
        danger: "border-border bg-status-danger/5 hover:bg-status-danger/10",
        special: "border-border bg-status-special/5 hover:bg-status-special/10",
      },
      active: {
        false: "",
        true: "",
      },
    },
    compoundVariants: [
      {
        tone: "default",
        active: true,
        className: "border-border bg-muted/40 ring-1 ring-foreground/20",
      },
      {
        tone: "success",
        active: true,
        className:
          "border-border bg-status-success/12 ring-1 ring-foreground/20",
      },
      {
        tone: "warning",
        active: true,
        className:
          "border-border bg-status-warning/12 ring-1 ring-foreground/20",
      },
      {
        tone: "info",
        active: true,
        className: "border-border bg-status-info/12 ring-1 ring-foreground/20",
      },
      {
        tone: "danger",
        active: true,
        className:
          "border-border bg-status-danger/12 ring-1 ring-foreground/20",
      },
      {
        tone: "special",
        active: true,
        className:
          "border-border bg-status-special/12 ring-1 ring-foreground/20",
      },
    ],
    defaultVariants: {
      variant: "default",
      tone: "none",
      active: false,
    },
  }
)

function Card({
  className,
  size = "default",
  variant = "default",
  tone = "none",
  active = false,
  ...props
}: React.ComponentProps<"div"> &
  VariantProps<typeof cardVariants> & { size?: "default" | "sm" }) {
  return (
    <div
      data-slot="card"
      data-size={size}
      className={cn(cardVariants({ variant, tone, active }), className)}
      {...props}
    />
  )
}

const cardHeaderVariants = cva(
  "group/card-header @container/card-header grid auto-rows-min items-start gap-1 rounded-none px-(--card-spacing) has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto] [.border-b]:pb-(--card-spacing)",
  {
    variants: {
      variant: {
        default: "",
        stat: "flex flex-row items-center justify-between px-3 pt-3 pb-1",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function CardHeader({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof cardHeaderVariants>) {
  return (
    <div
      data-slot="card-header"
      className={cn(cardHeaderVariants({ variant }), className)}
      {...props}
    />
  )
}

const cardTitleVariants = cva(
  "font-heading text-sm font-medium group-data-[size=sm]/card:text-sm",
  {
    variants: {
      variant: {
        default: "",
        stat: "font-sans text-2xs font-normal tracking-wider uppercase",
      },
      tone: {
        none: "",
        muted: "text-muted-foreground",
        success: "text-status-success",
        warning: "text-status-warning",
        info: "text-status-info",
        danger: "text-status-danger",
        special: "text-status-special",
      },
    },
    defaultVariants: {
      variant: "default",
      tone: "none",
    },
  }
)

function CardTitle({
  className,
  variant = "default",
  tone = "none",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof cardTitleVariants>) {
  return (
    <div
      data-slot="card-title"
      className={cn(cardTitleVariants({ variant, tone }), className)}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-xs/relaxed text-muted-foreground", className)}
      {...props}
    />
  )
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className
      )}
      {...props}
    />
  )
}

const cardContentVariants = cva("px-(--card-spacing)", {
  variants: {
    variant: {
      default: "",
      stat: "px-3 pb-3",
      compact: "space-y-2 p-3",
    },
  },
  defaultVariants: {
    variant: "default",
  },
})

function CardContent({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof cardContentVariants>) {
  return (
    <div
      data-slot="card-content"
      className={cn(cardContentVariants({ variant }), className)}
      {...props}
    />
  )
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        "flex items-center rounded-none border-t p-(--card-spacing)",
        className
      )}
      {...props}
    />
  )
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
  cardVariants,
}
