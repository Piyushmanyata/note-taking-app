import { motion } from "framer-motion";

type Props = {
  label: string;
  color: string;
};

export function BucketPill({ label, color }: Props) {
  return (
    <motion.span
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.1, ease: "easeOut" }}
      aria-label={`bucket: ${label}`}
      className="rounded-full border px-2 py-0.5 text-[11px]"
      style={{ color, backgroundColor: `${color}14`, borderColor: `${color}33` }}
    >
      {label}
    </motion.span>
  );
}
