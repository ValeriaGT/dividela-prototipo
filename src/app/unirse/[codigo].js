import { useLocalSearchParams } from 'expo-router';
import { VistaInvitacion } from '../../componentes/vista-invitacion';

export default function InvitacionPorRuta() {
  const { codigo } = useLocalSearchParams();
  return <VistaInvitacion key={codigo} codigo={codigo} />;
}
