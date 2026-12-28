type NotificationJobDetailRowProps = {
  label: string;
  value: React.ReactNode;
};

export const NotificationJobDetailRow = ({
  label,
  value,
}: NotificationJobDetailRowProps) => (
  <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-3">
    <p className="text-xs text-muted-foreground">{label}</p>
    <div className="text-right text-sm font-medium wrap-anywhere tabular-nums">
      {value}
    </div>
  </div>
);
