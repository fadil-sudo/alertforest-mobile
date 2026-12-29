"""Entry Hugging Face Spaces: FastAPI AlertForest dibungkus Gradio."""
import gradio as gr
import spaces


@spaces.GPU
def _gpu_dummy():
    return None
from app.main import app

demo = gr.Interface(fn=lambda lat, lon: 'Pakai POST /predict/risk', inputs=['number','number'], outputs='text', title='AlertForest ML Service')
app = gr.mount_gradio_app(app, demo, path='/gradio')
if __name__ == '__main__':
    import uvicorn
    uvicorn.run(app, host='0.0.0.0', port=7860)
