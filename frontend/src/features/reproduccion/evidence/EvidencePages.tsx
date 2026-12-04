import { PageHeader } from '../../../shared/ui/PageHeader'
import EvidenceView from './EvidenceView'

export const DriverEvidencePage = () => (<div><PageHeader title="Evidencias de identificación de conductor" description="Compara la foto de referencia con la captura y corrige el resultado." /><EvidenceView kind="driver" /></div>)
export const OperationEvidencePage = () => (<div><PageHeader title="Evidencias de supervisión de la operación" description="Alarmas de operación con su video e imágenes." /><EvidenceView kind="operation" /></div>)
export const EquipmentEvidencePage = () => (<div><PageHeader title="Evidencias de fallas de equipos" description="Alarmas de fallas de equipo con su video e imágenes." /><EvidenceView kind="equipment" /></div>)
