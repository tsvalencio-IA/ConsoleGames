# OT Games Oficial para Android — homologação

Aplicativo Android instalável (Activity Java e WebView do Android), usa o ConsoleGames oficial sem abrir Chrome para os jogos. A engine 3D e os oito jogos continuam no servidor **oficial** existente, não foram reescritos e não houve alteração no Firebase, nas regras ou na publicação web. A entrada é `https://otthi-world-campanha-teste.vercel.app/arcade/?android=1`. Precisa de conexão e Android System WebView atualizado.

Esta compilação de validação usa pacote próprio `br.com.thiaguinhosolucoes.arcade.official`, Android 7+, e assinatura padrão de depuração do runner. Não substitui a instalação ARCADE anterior, o WebAPK do Chrome nem o pacote OTThi World. Não desinstale os existentes. Sem a chave original, o APK de homologação não pode atualizar um APK de outro certificado; não garante atualização sobre o próximo build de CI sem uma chave estável. A futura versão final dependerá de uma chave guardada fora do Git e de aprovação específica.

A WebView tem armazenamento próprio. Entre com a mesma conta Firebase real já usada no jogo, usando a interface existente, e confira o progresso recuperado da nuvem; não crie outra conta. Dados exclusivamente locais de outro app/navegador não migram automaticamente. O app não solicita o acesso à câmera até uma tela do jogo pedir captura.

O workflow compila com Java 17/SDK 35, valida assinatura e pacote, guarda APK/evidência e testa a abertura de páginas oficiais em Android emulado, sem entrar em conta ou jogar. Teste físico e recuperação do perfil real exigem validação pelo dono. Nenhum segredo de assinatura nem credencial entra no repositório ou nos artefatos.
