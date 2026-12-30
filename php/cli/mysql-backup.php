<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(403);exit;}
require_once dirname(__DIR__).'/lib/Backup.php';

$mode=$argv[1]??'';$path=$argv[2]??'';
if(!in_array($mode,['create','verify','restore'],true)||$path===''||!str_starts_with($path,'/')||
    ($mode==='restore'&&($argv[3]??null)!=='--offline-confirm')){
    fwrite(STDERR,"Usage: php php/cli/mysql-backup.php create|verify /absolute/secure/backup.jsonl.gz\n".
        "  or: php php/cli/mysql-backup.php restore /absolute/secure/backup.jsonl.gz --offline-confirm\n");exit(2);
}
try{
    $result=match($mode){'create'=>Backup::create($path),'verify'=>Backup::verify($path),'restore'=>Backup::restore($path)};
    echo json_encode(['ok'=>true,'mode'=>$mode,'result'=>$result],JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR)."\n";
}catch(Throwable $e){fwrite(STDERR,"Backup operation failed: ".$e->getMessage()."\n");exit(1);}
