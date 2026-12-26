import os
import sys
import subprocess

def process_audio(input_file, output_file):
    # Trims the first 1.5 seconds of the audio file using ffmpeg
    cmd = [
        'ffmpeg', '-y', '-i', input_file, 
        '-ss', '00:00:01.500', '-c', 'copy', output_file
    ]
    try:
        subprocess.run(cmd, check=True, capture_output=True)
        print(f"Successfully trimmed audio: {output_file}")
    except subprocess.CalledProcessError as e:
        print(f"Error trimming audio: {e.stderr.decode()}")
        sys.exit(1)

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python3 trim_audio.py <input> <output>")
        sys.exit(1)
    process_audio(sys.argv[1], sys.argv[2])
