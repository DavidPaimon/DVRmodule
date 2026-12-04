import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Dialog, ErrorState, Select, Skeleton, toast } from '../../../shared/ui'
import { cmsRead, cmsWrite, errorText } from '../engine/api'

interface Login {
  lanAddress?: string
  deviceIp?: string
  deviceIp2?: string
  clientIp?: string
  clientIp2?: string
  clientIp3?: string
}
interface Detected {
  v4IP?: string
  myIPLocal?: string[]
}

export function OneClickIpScreen() {
  const qc = useQueryClient()
  const login = useQuery({ queryKey: ['sistema', 'login-actual'], queryFn: ({ signal }) => cmsRead<Login>('StandardServerAction_loginGet', undefined, signal), staleTime: 0 })
  const [detected, setDetected] = useState<Detected | null>(null)
  const [lan, setLan] = useState('')
  const [detecting, setDetecting] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const lock = useRef(false)

  const detect = async () => {
    setDetecting(true)
    try {
      const d = await cmsRead<Detected>('StandardServerAction_obtainIp')
      setDetected(d)
      setLan(d.myIPLocal?.[0] ?? '')
    } catch (e) {
      toast.error(`No se pudo detectar la IP. ${errorText(e)}`)
    } finally {
      setDetecting(false)
    }
  }

  const apply = async () => {
    if (!detected?.v4IP || lock.current) return
    lock.current = true
    setSaving(true)
    try {
      const ip = detected.v4IP
      await cmsWrite('StandardServerAction_SaveIP', { lanip: lan, deviceIp: ip, deviceIp2: ip, clientIp: ip, clientIp2: ip, clientIp3: ip })
      toast.success(`Se actualizaron las direcciones de inicio de sesión a ${ip}.`)
      setConfirm(false)
      void qc.invalidateQueries({ queryKey: ['sistema'] })
    } catch (e) {
      toast.error(`No se aplicó el cambio. ${errorText(e)}`)
    } finally {
      lock.current = false
      setSaving(false)
    }
  }

  if (login.isPending) return <Skeleton className="h-40 w-full" />
  if (login.isError) return <ErrorState message={errorText(login.error)} onRetry={() => void login.refetch()} />
  const cur = login.data
  const ip = detected?.v4IP ?? ''
  const rows: Array<[string, string | undefined, string]> = [
    ['Dirección local', cur.lanAddress, lan],
    ['IP pública para equipos 1 y 2', cur.deviceIp, ip],
    ['IP pública para clientes 1, 2 y 3', cur.clientIp, ip],
  ]
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">Pensado para instalaciones todo en uno: detecta la IP de este servidor y la usa como dirección de inicio de sesión. Reemplaza todas las direcciones a la vez.</p>
      <div>
        <Button variant="secondary" loading={detecting} onClick={() => void detect()}>
          Detectar la IP de este servidor
        </Button>
      </div>
      {detected && (
        <>
          {detected.myIPLocal && detected.myIPLocal.length > 0 && (
            <Select label="Dirección local a usar" value={lan} onChange={(e) => setLan(e.target.value)} options={detected.myIPLocal.map((v) => ({ value: v, label: v }))} />
          )}
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Antes y después del cambio</caption>
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="py-2 pr-3 font-medium">Dato</th>
                <th className="py-2 pr-3 font-medium">Ahora</th>
                <th className="py-2 font-medium">Quedaría</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([name, before, after]) => (
                <tr key={name} className="border-b border-line">
                  <td className="py-2 pr-3">{name}</td>
                  <td className="py-2 pr-3 break-all">{before || '—'}</td>
                  <td className="py-2 break-all font-medium">{after || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div>
            <Button disabled={!detected.v4IP || !lan} onClick={() => setConfirm(true)}>
              Usar esta IP como dirección de inicio de sesión
            </Button>
          </div>
        </>
      )}
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Reemplazar las direcciones de inicio de sesión"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              Cancelar
            </Button>
            <Button variant="danger" loading={saving} onClick={() => void apply()}>
              Sí, reemplazar
            </Button>
          </>
        }
      >
        <p className="text-sm">Los equipos y clientes se reconectarán a {ip}. Si no es alcanzable desde Internet quedarán sin conexión.</p>
      </Dialog>
    </div>
  )
}
