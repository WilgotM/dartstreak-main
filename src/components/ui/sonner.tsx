import { Toaster as Sonner, toast } from "sonner";

function Toaster(props: React.ComponentProps<typeof Sonner>) {
  return (
    <Sonner
      theme="dark"
      position="top-center"
      visibleToasts={2}
      toastOptions={{
        duration: 3500,
        style: {
          background: "#25262a",
          borderColor: "var(--hairline)",
          color: "var(--ink)",
          borderRadius: 16,
        },
      }}
      {...props}
    />
  );
}
export { Toaster, toast };
