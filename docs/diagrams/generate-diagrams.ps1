param([string]$OnlyDiagram = '')

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$OutDir = $PSScriptRoot
$Navy = [System.Drawing.ColorTranslator]::FromHtml('#17324D')
$Blue = [System.Drawing.ColorTranslator]::FromHtml('#E8F1FB')
$Teal = [System.Drawing.ColorTranslator]::FromHtml('#E6F5F2')
$Gold = [System.Drawing.ColorTranslator]::FromHtml('#FFF3D6')
$Gray = [System.Drawing.ColorTranslator]::FromHtml('#F2F5F8')
$Ink = [System.Drawing.ColorTranslator]::FromHtml('#203040')
$Border = [System.Drawing.ColorTranslator]::FromHtml('#526B82')

function New-Page([int]$Width, [int]$Height, [string]$Title, [string]$Subtitle) {
  $bitmap = [System.Drawing.Bitmap]::new($Width, $Height, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $graphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#FBFCFE'))
  $titleFont = [System.Drawing.Font]::new('Segoe UI', 28, [System.Drawing.FontStyle]::Bold)
  $subtitleFont = [System.Drawing.Font]::new('Segoe UI', 13, [System.Drawing.FontStyle]::Regular)
  $graphics.DrawString($Title, $titleFont, [System.Drawing.Brushes]::DarkSlateGray, 40, 22)
  $graphics.DrawString($Subtitle, $subtitleFont, [System.Drawing.Brushes]::DimGray, 42, 66)
  $titleFont.Dispose()
  $subtitleFont.Dispose()
  return @{ Bitmap = $bitmap; Graphics = $graphics; Width = $Width; Height = $Height }
}

function Draw-Box($Page, [int]$X, [int]$Y, [int]$W, [int]$H, [string]$Text, $Fill = $Blue, [float]$Size = 15) {
  $rect = [System.Drawing.Rectangle]::new($X, $Y, $W, $H)
  $brush = [System.Drawing.SolidBrush]::new($Fill)
  $pen = [System.Drawing.Pen]::new($Border, 2)
  $Page.Graphics.FillRectangle($brush, $rect)
  $Page.Graphics.DrawRectangle($pen, $rect)
  $font = [System.Drawing.Font]::new('Segoe UI', $Size)
  $format = [System.Drawing.StringFormat]::new()
  $format.Alignment = [System.Drawing.StringAlignment]::Center
  $format.LineAlignment = [System.Drawing.StringAlignment]::Center
  $format.Trimming = [System.Drawing.StringTrimming]::Word
  $inner = [System.Drawing.RectangleF]::new(($X + 10), ($Y + 8), ($W - 20), ($H - 16))
  $Page.Graphics.DrawString($Text, $font, [System.Drawing.Brushes]::DarkSlateGray, $inner, $format)
  $format.Dispose(); $font.Dispose(); $pen.Dispose(); $brush.Dispose()
}

function Draw-Entity($Page, [int]$X, [int]$Y, [int]$W, [int]$H, [string]$Name, [string[]]$Fields, $Fill = $Blue) {
  $Page.Graphics.FillRectangle([System.Drawing.SolidBrush]::new($Fill), $X, $Y, $W, $H)
  $Page.Graphics.DrawRectangle([System.Drawing.Pen]::new($Border, 2), $X, $Y, $W, $H)
  $Page.Graphics.FillRectangle([System.Drawing.SolidBrush]::new($Navy), $X, $Y, $W, 42)
  $headFont = [System.Drawing.Font]::new('Segoe UI', 17, [System.Drawing.FontStyle]::Bold)
  $bodyFont = [System.Drawing.Font]::new('Consolas', 11)
  $Page.Graphics.DrawString($Name, $headFont, [System.Drawing.Brushes]::White, ($X + 12), ($Y + 8))
  $line = 29
  $visible = [Math]::Min($Fields.Count, [Math]::Floor(($H - 50) / $line))
  for ($i = 0; $i -lt $visible; $i++) {
    $Page.Graphics.DrawString($Fields[$i], $bodyFont, [System.Drawing.Brushes]::DarkSlateGray, ($X + 14), ($Y + 50 + $i * $line))
  }
  $bodyFont.Dispose(); $headFont.Dispose()
}

function Draw-Arrow($Page, [int]$X1, [int]$Y1, [int]$X2, [int]$Y2, [string]$Label = '') {
  $pen = [System.Drawing.Pen]::new($Border, 2)
  $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::ArrowAnchor
  $Page.Graphics.DrawLine($pen, $X1, $Y1, $X2, $Y2)
  if ($Label) {
    $font = [System.Drawing.Font]::new('Segoe UI', 9)
    $midX = [int](($X1 + $X2) / 2); $midY = [int](($Y1 + $Y2) / 2)
    $distance = [Math]::Sqrt([Math]::Pow(($X2 - $X1), 2) + [Math]::Pow(($Y2 - $Y1), 2))
    $measure = $Page.Graphics.MeasureString($Label, $font)
    $labelWidth = [Math]::Min([Math]::Max(64, $measure.Width + 12), [Math]::Max(80, $distance - 8))
    $labelRect = [System.Drawing.RectangleF]::new(($midX - $labelWidth / 2), ($midY - 18), $labelWidth, 30)
    $format = [System.Drawing.StringFormat]::new()
    $format.Alignment = [System.Drawing.StringAlignment]::Center
    $format.LineAlignment = [System.Drawing.StringAlignment]::Center
    $format.Trimming = [System.Drawing.StringTrimming]::Word
    $Page.Graphics.FillRectangle([System.Drawing.Brushes]::White, $labelRect)
    $Page.Graphics.DrawString($Label, $font, [System.Drawing.Brushes]::DarkSlateGray, $labelRect, $format)
    $format.Dispose()
    $font.Dispose()
  }
  $pen.Dispose()
}

function Draw-Path($Page, [System.Drawing.Point[]]$Points, [string]$Label = '') {
  if ($Points.Count -lt 2) { return }
  for ($i = 0; $i -lt ($Points.Count - 2); $i++) {
    $pen = [System.Drawing.Pen]::new($Border, 2)
    $Page.Graphics.DrawLine($pen, $Points[$i], $Points[$i + 1])
    $pen.Dispose()
  }
  $last = $Points.Count - 1
  Draw-Arrow $Page $Points[$last - 1].X $Points[$last - 1].Y $Points[$last].X $Points[$last].Y $Label
}

function Draw-DashedLine($Page, [int]$X1, [int]$Y1, [int]$X2, [int]$Y2) {
  $pen = [System.Drawing.Pen]::new([System.Drawing.Color]::DarkGray, 1.5)
  $pen.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
  $Page.Graphics.DrawLine($pen, $X1, $Y1, $X2, $Y2)
  $pen.Dispose()
}

function Draw-Ellipse($Page, [int]$X, [int]$Y, [int]$W, [int]$H, [string]$Text) {
  $brush = [System.Drawing.SolidBrush]::new($Teal)
  $pen = [System.Drawing.Pen]::new($Border, 2)
  $Page.Graphics.FillEllipse($brush, $X, $Y, $W, $H)
  $Page.Graphics.DrawEllipse($pen, $X, $Y, $W, $H)
  $font = [System.Drawing.Font]::new('Segoe UI', 14)
  $format = [System.Drawing.StringFormat]::new()
  $format.Alignment = 'Center'; $format.LineAlignment = 'Center'
  $Page.Graphics.DrawString($Text, $font, [System.Drawing.Brushes]::DarkSlateGray, [System.Drawing.RectangleF]::new($X + 10, $Y + 6, $W - 20, $H - 12), $format)
  $format.Dispose(); $font.Dispose(); $brush.Dispose(); $pen.Dispose()
}

function Draw-Actor($Page, [int]$CenterX, [int]$TopY, [string]$Label) {
  $pen = [System.Drawing.Pen]::new($Navy, 3)
  $Page.Graphics.DrawEllipse($pen, ($CenterX - 17), $TopY, 34, 34)
  $Page.Graphics.DrawLine($pen, $CenterX, ($TopY + 34), $CenterX, ($TopY + 92))
  $Page.Graphics.DrawLine($pen, ($CenterX - 30), ($TopY + 52), ($CenterX + 30), ($TopY + 52))
  $Page.Graphics.DrawLine($pen, $CenterX, ($TopY + 92), ($CenterX - 27), ($TopY + 130))
  $Page.Graphics.DrawLine($pen, $CenterX, ($TopY + 92), ($CenterX + 27), ($TopY + 130))
  $font = [System.Drawing.Font]::new('Segoe UI', 13, [System.Drawing.FontStyle]::Bold)
  $Page.Graphics.DrawString($Label, $font, [System.Drawing.Brushes]::DarkSlateGray, ($CenterX - 75), ($TopY + 136), [System.Drawing.StringFormat]::GenericDefault)
  $font.Dispose(); $pen.Dispose()
}

function Save-Page($Page, [string]$Name) {
  if ($OnlyDiagram -and $OnlyDiagram -ne $Name) {
    $Page.Graphics.Dispose(); $Page.Bitmap.Dispose()
    return
  }
  $path = Join-Path $OutDir $Name
  $Page.Bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $Page.Graphics.Dispose(); $Page.Bitmap.Dispose()
  Write-Output "Wrote $Name"
}

# Use-case diagram: associations reflect the middleware role gates and ownership scope.
$p = New-Page 1700 1000 'Tower-Conquest — Use Cases' 'Actors and capabilities mapped to the current authentication and role rules.'
$p.Graphics.DrawRectangle([System.Drawing.Pen]::new($Navy, 2), 370, 120, 1000, 830)
$p.Graphics.DrawString('Tower-Conquest API', [System.Drawing.Font]::new('Segoe UI', 16, [System.Drawing.FontStyle]::Bold), [System.Drawing.Brushes]::DarkSlateGray, 395, 128)
Draw-Arrow $p 230 230 455 225
Draw-Path $p ([System.Drawing.Point[]]@([System.Drawing.Point]::new(230,230),[System.Drawing.Point]::new(340,230),[System.Drawing.Point]::new(340,300),[System.Drawing.Point]::new(900,300),[System.Drawing.Point]::new(900,225)))
Draw-Arrow $p 230 425 455 435
Draw-Path $p ([System.Drawing.Point[]]@([System.Drawing.Point]::new(230,230),[System.Drawing.Point]::new(310,250),[System.Drawing.Point]::new(310,550),[System.Drawing.Point]::new(820,550),[System.Drawing.Point]::new(900,430)))
Draw-Arrow $p 230 625 455 690
Draw-Path $p ([System.Drawing.Point[]]@([System.Drawing.Point]::new(230,625),[System.Drawing.Point]::new(340,585),[System.Drawing.Point]::new(850,585),[System.Drawing.Point]::new(900,470)))
Draw-Path $p ([System.Drawing.Point[]]@([System.Drawing.Point]::new(230,825),[System.Drawing.Point]::new(350,825),[System.Drawing.Point]::new(350,785),[System.Drawing.Point]::new(900,785),[System.Drawing.Point]::new(900,690)))
Draw-Arrow $p 1465 845 1250 855
Draw-Actor $p 160 165 'Player'; Draw-Actor $p 160 360 'Authenticated user'; Draw-Actor $p 160 560 'HOST'; Draw-Actor $p 160 760 'ADMIN'; Draw-Actor $p 1540 780 'Library Game Hub'
Draw-Ellipse $p 455 180 340 90 'Register and log in'
Draw-Ellipse $p 900 180 360 90 'Join and answer in a session'
Draw-Ellipse $p 455 390 390 100 'Manage owned question sets (any signed-in role)'
Draw-Ellipse $p 900 390 350 100 "Read session state and leaderboard`n(host or seated player)"
Draw-Ellipse $p 455 640 380 100 'Create and control sessions (HOST only)'
Draw-Ellipse $p 900 640 350 100 'Manage user roles (ADMIN only)'
Draw-Ellipse $p 900 810 350 90 'Read closed-game results (Hub key)'
Save-Page $p 'use-case.png'

# Class diagram: actual Sequelize entities and principal associations.
$p = New-Page 1900 1150 'Tower-Conquest — Class Diagram' 'Main Sequelize models; legacy tables are shown separately.'
Draw-Arrow $p 370 310 470 310 'owns'
Draw-Arrow $p 800 300 900 300 'contains'
Draw-Arrow $p 1290 300 1390 300 'has choices'
Draw-Arrow $p 300 490 520 600 'hosts'
Draw-Arrow $p 650 430 650 600 'games'
Draw-Arrow $p 800 755 900 755 'has seats'
Draw-Path $p ([System.Drawing.Point[]]@([System.Drawing.Point]::new(370,460),[System.Drawing.Point]::new(410,520),[System.Drawing.Point]::new(850,520),[System.Drawing.Point]::new(900,650))) 'account'
Draw-Arrow $p 1230 790 1390 790 'submits'
Draw-Arrow $p 1110 470 1500 600 'answer history'
Draw-Arrow $p 1590 430 1590 600 'selected choice'
Draw-Entity $p 40 190 330 300 'User' @('PK user_id', 'UQ username', 'school_id, full_name', 'email, role', 'password_hash', 'created_at, updated_at') $Blue
Draw-Entity $p 470 180 330 250 'QuestionSet' @('PK question_set_id', 'FK owner_id → User', 'title, description', 'cover_image_path', 'created_at, updated_at') $Teal
Draw-Entity $p 900 180 390 310 'Question' @('PK question_id', 'nullable FK question_set_id', 'nullable position', 'question_text', 'choices JSONB (legacy)', 'correct_answer_index', 'created_at, updated_at') $Blue
Draw-Entity $p 1390 190 420 250 'QuestionChoice' @('PK choice_id', 'FK question_id', 'choice_text, position', 'is_correct', 'one correct max / question', 'created_at, updated_at') $Teal
Draw-Entity $p 470 600 330 320 'GameSession' @('PK game_id', 'UQ session_code', 'FK host_id → User', 'FK question_set_id', 'status, current_position', 'question_started_at', 'started_at, ended_at') $Gold
Draw-Entity $p 900 630 330 250 'Player' @('PK player_id', 'FK game_id', 'FK user_id', 'UQ (game_id,user_id)', 'nickname, score', 'completed') $Blue
Draw-Entity $p 1390 600 420 330 'PlayerAnswer' @('PK answer_id', 'FK game_id / player_id', 'FK question_id / choice_id', 'elapsed_ms, is_correct', 'points_awarded', 'UQ (player_id,question_id)', 'answered_at') $Teal
Draw-Entity $p 40 700 330 180 'Leaderboard (legacy)' @('PK leaderboard_id', 'player_name, score', 'level_reached') $Gray
Draw-Entity $p 40 910 330 170 'GameSettings (legacy)' @('PK setting_id', 'music_volume, sfx_volume', 'is_muted') $Gray
Save-Page $p 'class.png'

# Sequence diagram: host starts, player answers, server persists and scores.
$p = New-Page 1900 1120 'Tower-Conquest — Gameplay Sequence' 'Representative create/join/start/answer flow; score and timer are server controlled.'
$xs = @(150, 520, 900, 1280, 1650)
$labels = @("Host / Player`nClient", "Express`nRoutes", "Gameplay`nService", "Sequelize`nRepository", 'PostgreSQL')
for ($i = 0; $i -lt $xs.Count; $i++) { Draw-Box $p ($xs[$i] - 105) 125 210 80 $labels[$i] $Blue 13; Draw-DashedLine $p $xs[$i] 205 $xs[$i] 1030 }
Draw-Arrow $p 255 260 415 260 'POST /sessions'
Draw-Arrow $p 625 315 795 315 'validate HOST + ownership'
Draw-Arrow $p 1005 370 1175 370 'create session'
Draw-Arrow $p 1400 420 1530 420 'INSERT WAITING session'
Draw-Arrow $p 255 490 415 490 'POST /players'
Draw-Arrow $p 625 545 795 545 'seat player'
Draw-Arrow $p 1005 600 1175 600 'INSERT player seat'
Draw-Arrow $p 255 665 415 665 'PATCH status=RUNNING'
Draw-Arrow $p 625 720 795 720 'start timer; position 1'
Draw-Arrow $p 255 785 415 785 'POST /answers (IDs only)'
Draw-Arrow $p 625 840 795 840 'check seat, current question, duplicate'
Draw-Arrow $p 1005 895 1175 895 'transaction: answer + score'
Draw-Arrow $p 1400 950 1530 950 'INSERT answer; increment score'
Draw-Arrow $p 1005 1000 625 1000 'return elapsed_ms + points'
Save-Page $p 'sequence.png'

# Activity diagram: actual manual host progression and player response.
$p = New-Page 1500 1250 'Tower-Conquest — Gameplay Activity' 'A host advances questions; the backend checks and scores each player answer.'
Draw-Box $p 510 120 480 80 'Host creates session from owned, non-empty set' $Blue 16
Draw-Arrow $p 750 200 750 245
Draw-Box $p 510 245 480 75 'Players join while status is WAITING' $Teal 16
Draw-Arrow $p 750 320 750 365
Draw-Box $p 510 365 480 75 'Host starts; server starts question timer' $Gold 16
Draw-Arrow $p 750 440 750 485
Draw-Box $p 510 485 480 75 'Player loads current question and safe choices' $Blue 16
Draw-Arrow $p 750 560 750 605
Draw-Box $p 510 605 480 90 'Server checks membership, current question, and prior answer' $Teal 15
Draw-Arrow $p 750 695 750 740
Draw-Box $p 510 740 480 85 'Server records answer, elapsed time, and score atomically' $Gold 15
Draw-Arrow $p 750 825 750 870
Draw-Box $p 510 870 480 75 'Host advances to the next position' $Blue 16
Draw-Arrow $p 990 905 1150 905 'more questions'
Draw-Arrow $p 1150 905 1150 520
Draw-Arrow $p 1150 520 990 520
Draw-Arrow $p 750 945 750 995 'last question'
Draw-Box $p 510 995 480 75 'Host closes session; completion is calculated' $Teal 16
Draw-Arrow $p 750 1070 750 1115
Draw-Box $p 510 1115 480 75 'Leaderboard and Hub results are available' $Gold 16
Save-Page $p 'activity.png'

# ERD: actual nine migration-defined tables and enforced links/indexes.
$p = New-Page 2100 1390 'Tower-Conquest — Entity Relationship Diagram' 'Migration-derived tables; foreign keys and uniqueness rules are listed with each table.'
Draw-Arrow $p 610 325 760 325 'owner_id'
Draw-Arrow $p 1320 325 1470 325 'set_id'
Draw-Arrow $p 1740 520 1740 600 'question_id'
Draw-Arrow $p 610 760 760 760 'game_id'
Draw-Arrow $p 330 520 330 600 'host_id'
Draw-Path $p ([System.Drawing.Point[]]@([System.Drawing.Point]::new(1470,480),[System.Drawing.Point]::new(1360,550),[System.Drawing.Point]::new(1360,970),[System.Drawing.Point]::new(1470,1040)))
Draw-Arrow $p 1910 900 1910 1020 'choice_id'
Draw-Entity $p 70 170 540 350 'users' @('PK user_id INTEGER', 'UQ username VARCHAR(255)', 'school_id, full_name, email', 'role, password_hash', 'created_at, updated_at') $Blue
Draw-Entity $p 760 170 560 350 'question_sets' @('PK question_set_id', 'FK owner_id → users (RESTRICT)', 'title VARCHAR(160)', 'description, cover_image_path', 'created_at, updated_at') $Teal
Draw-Entity $p 1470 170 560 350 'questions' @('PK question_id', 'FK question_set_id → question_sets (nullable)', 'position nullable; partial UQ (set,position)', 'question_text; choices JSONB legacy', 'correct_answer_index; timestamps') $Blue
Draw-Entity $p 70 600 540 300 'game_sessions' @('PK game_id; UQ session_code', 'FK host_id → users (RESTRICT)', 'FK question_set_id → question_sets (RESTRICT)', 'game_name, status, current_position', 'question timer; started_at; ended_at') $Gold
Draw-Entity $p 760 600 560 300 'players' @('PK player_id', 'FK game_id → game_sessions (CASCADE)', 'FK user_id → users (CASCADE)', 'UQ (game_id,user_id)', 'nickname, score, completed') $Blue
Draw-Entity $p 1470 600 560 300 'question_choices' @('PK choice_id', 'FK question_id → questions (CASCADE)', 'choice_text, position, is_correct', 'UQ (question_id,position)', 'partial UQ: one is_correct row') $Teal
Draw-Entity $p 70 1020 540 230 'leaderboard (legacy)' @('PK leaderboard_id', 'player_name, score, level_reached', 'timestamps; not used by result routes') $Gray
Draw-Entity $p 760 1020 560 230 'game_settings (legacy)' @('PK setting_id', 'music_volume, sfx_volume, is_muted', 'timestamps; no user FK') $Gray
Draw-Entity $p 1470 1020 560 300 'player_answers' @('PK answer_id', 'FK game_id → game_sessions', 'FK player_id → players', 'FK question_id → questions', 'FK choice_id → question_choices (RESTRICT)', 'elapsed_ms, is_correct, points_awarded', 'UQ (player_id,question_id); game index') $Gold
Save-Page $p 'erd.png'

# Architecture: actual runtime layers and integrations.
$p = New-Page 1800 1050 'Tower-Conquest — Application Architecture' 'Express REST API, layered backend, PostgreSQL persistence, and the Hub integration.'
Draw-Arrow $p 320 310 500 310 'JSON / multipart'
Draw-Arrow $p 800 310 980 310 'route dispatch'
Draw-Arrow $p 1280 310 1460 310 'SQL via Sequelize'
Draw-Arrow $p 1090 450 1090 600 'configuration'
Draw-Arrow $p 1600 420 1600 630 'result query'
Draw-Arrow $p 320 740 500 435 'X-Hub-Key'
Draw-Box $p 45 230 275 150 "Player / Host / Admin`nAPI clients" $Blue 17
Draw-Box $p 45 665 275 150 "Library Game Hub`nGET /results" $Gold 16
Draw-Box $p 500 190 300 245 "Express app`nHelmet + CORS`nJSON parser`nJWT / role middleware`nError handler" $Teal 15
Draw-Box $p 980 190 300 245 "API layers`nRouters`nControllers`nServices`nRepositories" $Blue 16
Draw-Box $p 1460 190 300 245 "Sequelize models`nTransactions`nAssociations`nUnique constraints" $Teal 15
Draw-Box $p 1460 630 300 145 "PostgreSQL`n9 migration-defined tables" $Gold 17
Draw-Box $p 980 600 300 190 "Environment config`nDATABASE_URL / DB_*`nDB_SSL / PORT`nJWT + Hub key`nCORS_ORIGINS" $Gray 14
Draw-Box $p 500 600 300 190 "Cover storage`nMemory validation`nUUID PNG/JPEG paths`nStatic /uploads/covers" $Gray 14
Draw-Arrow $p 800 690 980 690 'loads config'
Draw-Arrow $p 1280 690 1460 690 'database connection'
Draw-Arrow $p 650 435 650 600 'validated uploads'
Save-Page $p 'architecture.png'
