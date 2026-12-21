import os
import threading
import subprocess
from kivy.app import App
from kivy.uix.boxlayout import BoxLayout
from kivy.uix.button import Button
from kivy.uix.label import Label
from kivy.core.window import Window
from kivy.clock import Clock
from kivy.utils import platform

Window.clearcolor = (0.07, 0.07, 0.09, 1)

class CasualEditUI(BoxLayout):
    def __init__(self, **kwargs):
        super().__init__(orientation='vertical', padding=30, spacing=20, **kwargs)
        self.selected_video = None

        self.title = Label(
            text="Casual Edit",
            font_size='32sp',
            bold=True,
            color=(0, 0.9, 0.46, 1),
            size_hint=(1, 0.2)
        )
        self.add_widget(self.title)

        self.status = Label(
            text="اختر فيديو من الاستوديو لقص الصمت تلقائياً",
            font_size='16sp',
            halign='center',
            size_hint=(1, 0.3)
        )
        self.add_widget(self.status)

        self.pick_btn = Button(
            text="اختيار فيديو من الهاتف",
            font_size='18sp',
            bold=True,
            background_color=(0.16, 0.47, 1, 1),
            background_normal='',
            size_hint=(1, 0.15)
        )
        self.pick_btn.bind(on_press=self.open_file_chooser)
        self.add_widget(self.pick_btn)

        self.process_btn = Button(
            text="قص الصمت الآن",
            font_size='18sp',
            bold=True,
            background_color=(0, 0.9, 0.46, 1),
            color=(0, 0, 0, 1),
            background_normal='',
            size_hint=(1, 0.15),
            disabled=True
        )
        self.process_btn.bind(on_press=self.start_processing)
        self.add_widget(self.process_btn)

    def open_file_chooser(self, instance):
        if platform == 'android':
            from android.permissions import request_permissions, Permission
            request_permissions([Permission.READ_EXTERNAL_STORAGE, Permission.WRITE_EXTERNAL_STORAGE, Permission.READ_MEDIA_VIDEO])
            from plyer import filechooser
            filechooser.open_file(on_selection=self.handle_selection, filters=["*.mp4", "*.mov", "*.mkv"])
        else:
            self.status.text = "هذه الميزة تعمل على الأندرويد"

    def handle_selection(self, selection):
        if selection:
            self.selected_video = selection[0]
            name = os.path.basename(self.selected_video)
            Clock.schedule_once(lambda dt: self.update_ui_selected(name))

    def update_ui_selected(self, name):
        self.status.text = f"تم اختيار:\n{name}"
        self.process_btn.disabled = False

    def start_processing(self, instance):
        self.process_btn.disabled = True
        self.pick_btn.disabled = True
        self.status.text = "جاري تحليل الصوت وقص الصمت...\nقد يستغرق ذلك بضع ثوانٍ"
        threading.Thread(target=self.process_video).start()

    def process_video(self):
        try:
            out_dir = "/storage/emulated/0/Download" if platform == 'android' else "."
            output_path = os.path.join(out_dir, "CasualEdit_Output.mp4")
            
            # استخدام محرك FFmpeg السريع لقص الصمت مباشرة على الأندرويد
            cmd = [
                "ffmpeg", "-y", "-i", self.selected_video,
                "-af", "silenceremove=stop_periods=-1:stop_duration=0.5:stop_threshold=-38dB",
                "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac",
                output_path
            ]
            subprocess.run(cmd, check=True)
            Clock.schedule_once(lambda dt: self.finish_ui(f"تم الحفظ بنجاح في التنزيلات:\nCasualEdit_Output.mp4"))
        except Exception as e:
            Clock.schedule_once(lambda dt: self.finish_ui(f"حدث خطأ:\n{str(e)}"))

    def finish_ui(self, msg):
        self.status.text = msg
        self.process_btn.disabled = False
        self.pick_btn.disabled = False

class CasualEditApp(App):
    def build(self):
        return CasualEditUI()

if __name__ == '__main__':
    CasualEditApp().run()
