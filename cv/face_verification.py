from deepface import DeepFace
import os

print(os.path.exists("test/selfie.jpg"))
print(os.path.exists("test/registered.jpg"))

try:
    result = DeepFace.verify(
        img1_path = "test/selfie.jpg",
        img2_path = "test/registered.jpg",
        model_name = 'Facenet',
        enforce_detection = False
    )
    print(result)
except Exception as e:
    print(f"Error: {e}")