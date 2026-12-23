// AVTOMATIK YARATILGAN — tahrirlamang. Manba: design/icons/order-timeline.svg
import { SvgIcon } from '../SvgIcon';
import type { IconProps } from '../types';
export function OrderTimeline(props: IconProps) {
  return (
    <SvgIcon {...props}>
      <circle cx={6} cy={5} r={2} />
      <circle cx={6} cy={12} r={2} />
      <circle cx={6} cy={19} r={2} />
      <path d="M6 7v3M6 14v3M11 5h9M11 12h7M11 19h5" />
    </SvgIcon>
  );
}
