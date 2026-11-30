import BackupAdmin from '../Administrador/BackupAdmin';
import { backupDroidTycoonService } from '../../services/api';

function BackupDroidTycoonAdmin() {
  return (
    <BackupAdmin
      servicioBackup={backupDroidTycoonService}
      titulo="Backup de Droid Tycoon"
      subtitulo="Genera backups de las tablas de Droid Tycoon en formato SQL"
      prefijoNombreArchivo="003_backup_droid_tycoon"
    />
  );
}

export default BackupDroidTycoonAdmin;
