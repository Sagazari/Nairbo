#!/usr/bin/env python3
from PIL import Image, ImageDraw, ImageFont
import os, subprocess, textwrap, tempfile
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
ASSET=os.path.join(ROOT,'public','assets')
os.makedirs(ASSET,exist_ok=True)
tmp=tempfile.mkdtemp(prefix='nairbo-tutorial-')
W,H=1280,720
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def f(size,strong=False): return ImageFont.truetype(bold if strong else font,size)
slides=[
('NAIRBO','Guia rápido da plataforma','Organize sua empresa, convide pessoas e acompanhe tudo em um só lugar.','Bem-vindo à Nairbo. Neste guia você vai aprender a configurar sua conta, criar uma organização, convidar membros e usar os recursos principais.'),
('01 · SUA CONTA','Configure seu perfil','Abra Configurações para editar seu nome e adicionar uma foto de perfil.','Primeiro, acesse as configurações da conta. Na seção Perfil, ajuste seu nome. Em Foto de perfil, escolha uma imagem PNG, JPG ou WebP de até cento e oitenta quilobytes.'),
('02 · ORGANIZAÇÕES','Crie seu espaço de trabalho','No menu Empresa, abra Organizações e selecione Nova organização.','Para começar a trabalhar em equipe, abra Organizações no menu Empresa. Toque em Nova organização, informe o nome e uma descrição e confirme.'),
('03 · MEMBROS','Convide pessoas pelo nome','Abra sua organização, selecione Convidar membro e informe o nome exato da conta.','Dentro da organização, use Convidar membro. Digite o nome da conta cadastrada na Nairbo e envie o convite. A pessoa precisa aceitar antes de entrar.'),
('04 · CONVITES','Aceite um convite recebido','Em Planos, use Entrar como Membro. Você também pode abrir Empresa e Convites.','Quem recebeu um convite pode abrir Planos e tocar em Entrar como Membro, ou acessar Convites no menu Empresa. Confira a organização e escolha Aceitar ou Recusar.'),
('05 · CANAIS','Organize a comunicação','Crie canais para conversas, anúncios, arquivos e tarefas.','Os canais ficam dentro de cada organização. Administradores podem criar canais de conversa, anúncios, arquivos ou tarefas. Use nomes claros para separar os assuntos.'),
('06 · PERMISSÕES','Defina o acesso de cada pessoa','Escolha um cargo e personalize permissões de leitura, mensagens, membros, canais e configurações.','Na lista de membros, escolha Administrador, Membro ou Visualizador. Em Permissões, controle separadamente quem pode visualizar, enviar mensagens, gerenciar membros, criar canais ou editar configurações.'),
('07 · PLANOS','Entre como membro','A opção Entrar como Membro abre a central de convites da sua conta.','Os planos apresentam as opções da plataforma. Se você foi convidado para uma organização, use Entrar como Membro para localizar os convites recebidos.'),
('08 · SUPORTE','Abra e acompanhe chamados','Na página Suporte, selecione Novo chamado, escolha uma categoria e descreva o problema.','Se precisar de ajuda, abra Suporte e toque em Novo chamado. Escolha a categoria, informe o assunto e explique o que aconteceu. Depois acompanhe as mensagens e o status na mesma página.'),
('EMPATHIC','Criada pela Empathic','Gabryel Nascimento · CEO  |  Igor Marques · COO\nDavi Novais · CMO  |  Rafael Washington · CCO','A Nairbo AI foi criada pela Empathic. Fundadores: Gabryel Nascimento, CEO; Igor Marques, COO; Davi Novais, CMO e Diretor de Marketing; Rafael Washington, CCO e Diretor Comercial. Obrigado por usar a Nairbo.')
]
for i,(eyebrow,title,subtitle,narration) in enumerate(slides):
    im=Image.new('RGB',(W,H),(15,17,20)); d=ImageDraw.Draw(im)
    d.rounded_rectangle((70,65,1210,655),radius=28,outline=(55,59,65),width=2)
    d.rounded_rectangle((110,110,118,610),radius=4,fill=(226,112,54))
    d.text((155,135),eyebrow,font=f(22,True),fill=(231,132,79))
    y=215
    for line in textwrap.wrap(title,width=28):
        d.text((155,y),line,font=f(62,True),fill=(246,246,243)); y+=78
    y+=28
    for line in subtitle.splitlines():
        for ln in textwrap.wrap(line,width=58):
            d.text((160,y),ln,font=f(29),fill=(180,185,192)); y+=42
    d.text((155,590),'NAIRBO  ·  EMPATHIC',font=f(17,True),fill=(120,126,134))
    frame=os.path.join(tmp,f'slide{i:02d}.png'); im.save(frame)
    wav=os.path.join(tmp,f'audio{i:02d}.wav')
    subprocess.run(['espeak-ng','-v','pt-br','-s','148','-a','165','-w',wav,narration],check=True)
    padded=os.path.join(tmp,f'pad{i:02d}.wav')
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',wav,'-af','apad=pad_dur=7,atrim=0:7','-ar','44100',padded],check=True)
slides_file=os.path.join(tmp,'slides.txt')
with open(slides_file,'w') as fobj:
    for i in range(len(slides)): fobj.write(f"file '{tmp}/slide{i:02d}.png'\nduration 7\n")
    fobj.write(f"file '{tmp}/slide{len(slides)-1:02d}.png'\n")
audio_file=os.path.join(tmp,'audio.txt')
with open(audio_file,'w') as fobj:
    for i in range(len(slides)): fobj.write(f"file '{tmp}/pad{i:02d}.wav'\n")
video=os.path.join(tmp,'video.mp4'); audio=os.path.join(tmp,'audio.m4a')
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',slides_file,'-fps_mode','vfr','-vf','scale=854:480','-c:v','libx264','-preset','medium','-crf','32','-pix_fmt','yuv420p',video],check=True)
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',audio_file,'-c:a','aac','-b:a','48k',audio],check=True)
subprocess.run(['ffmpeg','-y','-loglevel','error','-i',video,'-i',audio,'-c:v','copy','-c:a','aac','-shortest','-movflags','+faststart',os.path.join(ASSET,'nairbo-tutorial.mp4')],check=True)
print('Tutorial renderizado:',os.path.join(ASSET,'nairbo-tutorial.mp4'))
