import { LinkButton, Message } from '../../components/ui';

export function NotConfigured() {
  return (
    <Message title="Las salas aún no están disponibles" action={<LinkButton to="/solo" tone="mango">Jugar solo</LinkButton>}>
      Esta versión del juego se publicó sin conexión a un servidor de partidas.
    </Message>
  );
}
