# Project Architecture

- Run AI inference only in server-side edge functions through the Lovable AI Gateway SDK; keep client requests bounded and preserve a local offline guidance path so provider credentials and prompts stay out of browser code.