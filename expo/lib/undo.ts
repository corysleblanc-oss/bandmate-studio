import { useCallback } from "react";

import { useToast } from "@/components/ui/Toast";

/**
 * Removes something from the screen at once and offers Undo; the real delete runs only once the offer has passed.
 */
export function useUndoableDelete() {
  const toast = useToast();
  return useCallback(
    (options: { message: string; hide: () => void; restore: () => void; commit: () => Promise<unknown> }) => {
      options.hide();
      let undone = false;
      const timer = setTimeout(() => {
        if (!undone) options.commit().catch(options.restore);
      }, 6200);
      toast.show({
        message: options.message,
        action: {
          label: "Undo",
          onPress: () => {
            undone = true;
            clearTimeout(timer);
            options.restore();
          },
        },
      });
    },
    [toast],
  );
}
