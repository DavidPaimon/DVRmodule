import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { queryClient } from '../../../shared/api/queryClient'
import type { MonitorVehicle } from '../types'

export function makeVehicle(over: Partial<MonitorVehicle> = {}, online = true): MonitorVehicle {
  return {
    id: 77,
    plate: 'ABC123',
    abbr: 'ABC123',
    teamId: 1,
    teamName: 'Flota',
    companyId: 1,
    companyName: 'Empresa',
    groupName: '',
    devices: [{ id: 'DEV001', sim: '', model: null, channels: 4, channelNames: ['Frontal', 'Cabina', '', ''] }],
    devIdnos: ['DEV001'],
    iconType: 1,
    vehicleType: null,
    usageStatus: 0,
    serviceEnd: null,
    speedLimit: null,
    channelCount: 4,
    channelNames: [],
    linesOperation: '',
    live: { state: online ? 'parked' : 'offline', online, gpsValid: true, still: true, acc: null, speedKmh: 0, headingDeg: 0, lat: 0, lng: 0, gpsTime: null, address: null, mileageKm: null, alarms: [], info: [], driverName: null, offlineHours: null },
    ...over,
  }
}

export const withCsrf = () => {
  document.cookie = 'dvr_csrf=test-token; Path=/'
}

export const renderWithQuery = (ui: ReactElement) => render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
