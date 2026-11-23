from fastapi import FastAPI

app = FastAPI(title="Wildlife ML service")


# the species prediction endpoint is added in phase 4
@app.get("/health")
def health():
    return {"status": "ok"}
