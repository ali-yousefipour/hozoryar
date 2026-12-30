<?php
declare(strict_types=1);
require_once __DIR__.'/Db.php';

/** Portable logical backup for small/medium shared-host installations.
 *  Restores only into a fully migrated, EMPTY Hozoryar database.
 */
final class Backup {
    public const TABLES=[
        'companies','platform_admins','zones','users','company_settings',
        'shifts','assignments','attendance','attendance_events','attendance_corrections',
        'locations','location_history','monitoring_events','audit_logs',
        'personnel_requests','request_decisions','substitute_assignments',
        'company_holidays','official_calendar_years','work_month_archives',
        'work_month_reviews','work_month_finance'
    ];
    private static function write($stream,array $row,HashContext $digest): void {
        $line=json_encode($row,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR)."\n";
        hash_update($digest,$line);
        if(gzwrite($stream,$line)!==strlen($line))throw new RuntimeException('Backup write failed');
    }
    private static function read($stream): ?array {
        $line=gzgets($stream,8*1024*1024);
        if($line===false)return null;
        if(!str_ends_with($line,"\n"))throw new RuntimeException('Truncated or oversized backup record');
        return [$line,json_decode($line,true,512,JSON_THROW_ON_ERROR)];
    }
    public static function create(string $path): array {
        if(is_file($path)||is_link($path))throw new RuntimeException('Destination already exists');
        $dir=realpath(dirname($path));if($dir===false||!is_dir($dir)||!is_writable($dir))throw new RuntimeException('Destination directory unavailable');
        $public=realpath(dirname(__DIR__).'/app');
        if($public!==false&&($dir===$public||str_starts_with($dir,$public.'/')))throw new RuntimeException('Backup cannot be stored in public web directory');
        $temp=tempnam($dir,'.hozoryar-backup-');if($temp===false)throw new RuntimeException('Cannot allocate backup file');
        chmod($temp,0600);$stream=@gzopen($temp,'wb6');if($stream===false){unlink($temp);throw new RuntimeException('Cannot create backup file');}
        $pdo=Db::pdo();$counts=[];$digest=hash_init('sha256');
        try{
            // REPEATABLE READ snapshot prevents rows changing midway through the export.
            $pdo->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');$pdo->beginTransaction();
            self::write($stream,['format'=>'hozoryar-mysql-v1','created_at'=>gmdate('c'),'tables'=>self::TABLES],$digest);
            foreach(self::TABLES as $name){$n=0;$stmt=$pdo->query('SELECT * FROM `'.$name.'`');
                while(($row=$stmt->fetch(PDO::FETCH_ASSOC))!==false){self::write($stream,['table'=>$name,'data'=>$row],$digest);$n++;}
                $stmt->closeCursor();$counts[$name]=$n;
            }
            $pdo->commit();
            $footer=['end'=>true,'counts'=>$counts,'sha256'=>hash_final($digest)];
            $line=json_encode($footer,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR)."\n";
            if(gzwrite($stream,$line)!==strlen($line))throw new RuntimeException('Backup finalization failed');
            gzclose($stream);$stream=null;
            if(!link($temp,$path))throw new RuntimeException('Destination exists or cannot be published');
            return ['counts'=>$counts,'bytes'=>filesize($path)];
        }catch(Throwable $e){if($pdo->inTransaction())$pdo->rollBack();if($stream!==null)gzclose($stream);throw $e;}
        finally{if(is_file($temp))unlink($temp);}
    }
    private static function walk(string $path,?callable $consume=null): array {
        if(!is_file($path)||is_link($path))throw new RuntimeException('Backup file missing or symbolic link');
        $stream=@gzopen($path,'rb');if($stream===false)throw new RuntimeException('Cannot read backup');
        $digest=hash_init('sha256');$counts=array_fill_keys(self::TABLES,0);$header=null;$footer=null;$index=0;
        try{
            while(($entry=self::read($stream))!==null){[$line,$item]=$entry;
                if(!is_array($item))throw new RuntimeException('Invalid backup record');
                if($index++===0){
                    if(($item['format']??null)!=='hozoryar-mysql-v1'||($item['tables']??null)!==self::TABLES)
                        throw new RuntimeException('Unknown backup format or schema');
                    $header=$item;hash_update($digest,$line);continue;
                }
                if(($item['end']??false)===true){$footer=$item;break;}
                $table=$item['table']??null;$data=$item['data']??null;
                if(!is_string($table)||!array_key_exists($table,$counts)||!is_array($data)||array_is_list($data))
                    throw new RuntimeException('Invalid backup table or row');
                $counts[$table]++;hash_update($digest,$line);
                if($consume!==null)$consume($table,$data);
            }
            if($footer===null||($footer['sha256']??null)!==hash_final($digest)||($footer['counts']??null)!==$counts||gzgets($stream)!==false)
                throw new RuntimeException('Backup checksum, counts or end marker mismatch');
            return ['created_at'=>$header['created_at'],'counts'=>$counts];
        }finally{gzclose($stream);}
    }
    public static function verify(string $path): array {return self::walk($path);}
    public static function restore(string $path): array {
        // Authenticate the entire file BEFORE touching the destination database.
        $info=self::verify($path);$pdo=Db::pdo();
        $pdo->beginTransaction();
        try{
            foreach(self::TABLES as $table){
                $n=(int)Db::one('SELECT COUNT(*) n FROM `'.$table.'`')['n'];
                if($n!==0)throw new RuntimeException('Restore requires an empty target database: '.$table);
            }
            self::walk($path,static function(string $table,array $row) use($pdo): void {
                if(!$row)throw new RuntimeException('Empty backup row');
                foreach(array_keys($row) as $column)if(!preg_match('/^[a-z][a-z0-9_]*$/',$column))throw new RuntimeException('Invalid column');
                $columns=array_keys($row);
                $sql='INSERT INTO `'.$table.'` ('.implode(',',array_map(fn($c)=>'`'.$c.'`',$columns)).') VALUES ('.implode(',',array_fill(0,count($columns),'?')).')';
                $pdo->prepare($sql)->execute(array_values($row));
            });
            $pdo->commit();return $info;
        }catch(Throwable $e){if($pdo->inTransaction())$pdo->rollBack();throw $e;}
    }
}
