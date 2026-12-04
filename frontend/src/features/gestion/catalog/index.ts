import type { EntityConfig } from '../engine/types'
import { banners } from './banners'
import { companies } from './companies'
import { devices } from './devices'
import { drivers } from './drivers'
import { maturity } from './maturity'
import { menuGroups } from './menuGroups'
import { notices } from './notices'
import { regions } from './regions'
import { roles } from './roles'
import { sims } from './sims'
import { upkeep } from './upkeep'
import { users } from './users'
import { vehicles } from './vehicles'
import { drivingCertificates, insurances, repairs, transportCertificates } from './vehicleDocs'

/** Catálogos CRUD por entidad. Las pantallas «Flotas» y «Funciones comunes» tienen página propia. */
export const catalogs: EntityConfig[] = [
  vehicles, drivers, users, roles, companies, regions, devices, sims, drivingCertificates, transportCertificates,
  insurances, repairs, upkeep, maturity, notices, banners, menuGroups,
]

export const catalogByMenuName: Record<string, EntityConfig> = Object.fromEntries(catalogs.map((c) => [c.menuName, c]))
