import { useEffect, useState } from "react";

export function useScrollVisibility() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let previousY = window.scrollY;
    const handleScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      const difference = currentY - previousY;
      if (currentY < 48) setVisible(true);
      else if (difference > 7) setVisible(false);
      else if (difference < -7) setVisible(true);
      previousY = currentY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return visible;
}
