// Provider va tema
export { UIProvider, type UIProviderProps } from './UIProvider';
export { ThemeProvider, useTheme, type ThemeProviderProps } from './theme/ThemeProvider';
export { ThemeToggle, type ThemeToggleProps } from './theme/ThemeToggle';
export { DesignToggle, type DesignToggleProps } from './theme/DesignToggle';
export { initDesign, DESIGN_STORAGE_KEY, type DesignMode } from './theme/design';
export { initTheme, THEME_STORAGE_KEY, type ResolvedTheme, type ThemeMode } from './theme/theme';

// Ikonkalar
export { Icon, ICON_NAMES, type IconProps } from './icons';

// Yordamchilar
export { cn } from './lib/cn';

// Brend
export { SubscriptionBanner, type SubscriptionBannerProps } from './license/SubscriptionBanner';
export {
  SuspendedScreen,
  type SuspendedScreenContact,
  type SuspendedScreenProps,
} from './license/SuspendedScreen';
export { haptic } from './lib/haptic';
export { compressImage, type CompressOptions } from './lib/image';
export { DURATION, EASE_OUT, SPRING } from './lib/motion';
export { MQ_DESKTOP, MQ_PHONE, useIsPhone, useMediaQuery } from './lib/useMediaQuery';

// Komponentlar
export { BottomTabBar, type BottomTabBarProps } from './components/BottomTabBar';
export {
  Button,
  buttonClass,
  type ButtonProps,
  type ButtonSize,
  type ButtonVariant,
} from './components/Button';
export { Card, type CardProps } from './components/Card';
export { Switch, type SwitchProps } from './components/Switch';
export {
  ChoiceList,
  type ChoiceListProps,
  IconTile3D,
  ListButtonRow,
  ListGroup,
  ListRow,
  type ListButtonRowProps,
  type ListGroupProps,
  type ListIconTone,
  type ListRowProps,
} from './components/ListGroup';
export { Chip, juiceDotClass, type ChipProps, type JuiceTone } from './components/Chip';
export { UserAvatar, nameInitials, type UserAvatarProps } from './components/UserAvatar';
export { CodeInput, type CodeInputProps } from './components/CodeInput';
export { Combobox, type ComboboxOption, type ComboboxProps } from './components/Combobox';
export { ConfirmDialog, type ConfirmDialogProps } from './components/ConfirmDialog';
export { DataTable, type ColumnDef, type DataTableProps } from './components/DataTable';
export { Dialog, type DialogProps } from './components/Dialog';
export { IconButton, type IconButtonProps } from './components/IconButton';
export { Input, type InputProps } from './components/Input';
export { Logo, type LogoProps } from './components/Logo';
export { SmyMark } from './components/SmyMark';
export {
  AnimatedNumber,
  Money,
  type AnimatedNumberProps,
  type MoneyProps,
} from './components/Money';
export { useCountUp } from './lib/useCountUp';
export { MoneyInput, type MoneyInputProps } from './components/MoneyInput';
export type { NavItem } from './components/nav';
export { PasswordInput, type PasswordInputProps } from './components/PasswordInput';
export { PaymentBadge, type PaymentBadgeProps } from './components/PaymentBadge';
export { PhoneInput, type PhoneInputProps } from './components/PhoneInput';
export { PlateBadge, PlateInput, type PlateInputProps } from './components/Plate';
export { PhotoCapture, type PhotoCaptureProps } from './components/PhotoCapture';
export {
  SegmentedControl,
  type SegmentedControlProps,
  type SegmentedItem,
} from './components/SegmentedControl';
export { Select, type SelectOption, type SelectProps } from './components/Select';
export { Sheet, type SheetProps } from './components/Sheet';
export { Sidebar, type SidebarGroup, type SidebarProps } from './components/Sidebar';
export {
  SignaturePad,
  type SignaturePadHandle,
  type SignaturePadProps,
} from './components/SignaturePad';
export { Spinner } from './components/Spinner';
export {
  EmptyState,
  ErrorState,
  Skeleton,
  SkeletonCard,
  SkeletonGroup,
  type EmptyStateProps,
  type ErrorStateProps,
} from './components/States';
export { StatCard, type StatCardProps } from './components/StatCard';
export { Sparkline, type SparklineProps } from './components/Sparkline';
export {
  DutyDot,
  StatusBadge,
  type DutyStatus,
  type StatusBadgeProps,
} from './components/StatusBadge';
export { ProductArt, type ProductArtProps } from './components/ProductArt';
export { Stepper, type StepperProps } from './components/Stepper';
export { SwipeToConfirm, type SwipeToConfirmProps } from './components/SwipeToConfirm';
export { Tabs, TabsContent, TabsList, TabsTrigger } from './components/Tabs';
export { Textarea, type TextareaProps } from './components/Textarea';
export { Timeline, type TimelineItem, type TimelineState } from './components/Timeline';
export { Toaster, toast } from './components/Toast';
export {
  accentToneClass,
  statusBorderClass,
  statusDotClass,
  statusSolidClass,
  statusToneClass,
  accentTile,
  tileToneClass,
  tileSoftClass,
  type AccentTone,
  type TileTone,
} from './components/tones';
export { IconTile, actionTileClass, type IconTileProps } from './components/IconTile';
export { ProductThumbs, type ProductThumbsProps } from './components/ProductThumbs';

// Xarita / navigatsiya
export {
  NavigateButton,
  NavigatorInstallDialog,
  type NavigateButtonProps,
} from './map/NavigateButton';
export {
  MapView,
  type MapLine,
  type MapHeatPoint,
  type MapMarkerData,
  type MapMoveState,
  type MapVehicle,
  type MapViewHandle,
  type MapViewLabels,
  type MapViewProps,
  type MarkerTone,
  type VehicleTone,
} from './map/MapView';
export {
  AddressPicker,
  reverseKey,
  type AddressGeocoder,
  type AddressPickerLabels,
  type AddressPickerProps,
  type AddressPickerResult,
} from './map/AddressPicker';
export { loadYmaps, MapUnavailableError } from './map/loadYmaps';
export { boundsOf, clusterPoints, type ClusterItem, type GeoPoint } from './map/clusters';
export { navigationUrls, openNavigation, type LatLon, type NavProvider } from './map/navigation';

// Maketlar
export {
  AppShell,
  PageBody,
  PageHeader,
  PageHeaderAccessory,
  type AppShellProps,
  type PageHeaderProps,
  type ShellNavItem,
} from './layout/AppShell';
export { AuthLayout, type AuthLayoutProps } from './layout/AuthLayout';
export { UI_STRINGS_UZ, UiStringsProvider, useUiStrings, type UiStrings } from './lib/ui-strings';
