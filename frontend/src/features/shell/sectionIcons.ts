import { Bus, FileBarChart, History, Home, LayoutGrid, MapPin, Settings, ShieldAlert, SlidersHorizontal, Wrench, type LucideIcon } from 'lucide-react'
import type { SectionId } from '../navigation/menuMap'

export const SECTION_ICON: Record<SectionId, LucideIcon> = {
  inicio: Home,
  monitoreo: MapPin,
  reproduccion: History,
  seguridad: ShieldAlert,
  reportes: FileBarChart,
  gestion: Wrench,
  reglas: SlidersHorizontal,
  sistema: Settings,
  otros: LayoutGrid,
}

export const BrandIcon = Bus
