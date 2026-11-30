import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const kbdVariants = cva(
  "pointer-events-none inline-flex w-fit items-center justify-center gap-1 rounded-none bg-muted font-sans font-medium text-muted-foreground select-none in-data-[slot=tooltip-content]:bg-background/20 in-data-[slot=tooltip-content]:text-background dark:in-data-[slot=tooltip-content]:bg-background/10 [&_svg:not([class*='size-'])]:size-3",
  {
    variants: {
      size: {
        default: "h-5 min-w-5 px-1 text-xs",
        sm: "h-4.5 min-w-4.5 px-1 text-2xs",
        xs: "h-4 min-w-4 px-1 text-3xs",
      },
    },
    defaultVariants: {
      size: "default",
    },
  }
)

function Kbd({
  className,
  size = "default",
  ...props
}: React.ComponentProps<"kbd"> & VariantProps<typeof kbdVariants>) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(kbdVariants({ size }), className)}
      {...props}
    />
  )
}

function KbdGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <kbd
      data-slot="kbd-group"
      className={cn("inline-flex items-center gap-1", className)}
      {...props}
    />
  )
}

export { Kbd, KbdGroup, kbdVariants }
