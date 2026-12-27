// Browsers can deny storage access or reject writes even after a successful read.
function preferences(area: "localStorage" | "sessionStorage") {
  return {
    get(key: string) {
      try {
        return window[area].getItem(key);
      } catch {
        return null;
      }
    },
    set(key: string, value: string | null) {
      try {
        if (value === null) window[area].removeItem(key);
        else window[area].setItem(key, value);
      } catch {
        // Preferences are optional. Authentication storage is managed by Supabase.
      }
    },
  };
}

export const local = preferences("localStorage");
export const session = preferences("sessionStorage");
