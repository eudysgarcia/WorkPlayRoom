import { useNavigate } from 'react-router';
import { Card } from '../../components/ui';
import { toast } from '../../stores/toasts';
import { ProfileForm } from './ProfileForm';

export function ProfilePage() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto grid max-w-xl gap-5">
      <h1 className="text-4xl">Tu perfil</h1>
      <Card>
        <ProfileForm submitLabel="Guardar" onSaved={() => { toast('Perfil guardado', 'good'); void navigate('/'); }} />
      </Card>
      <p className="px-2 text-muted">Juegas como invitado. Tu perfil vive en este navegador: no pedimos correo ni contraseña.</p>
    </div>
  );
}
